import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { type Env } from "../src/index";
import { sha256Hex, utcNow } from "../src/http";
import { makeD1, makeR2 } from "./support/d1";

const SITE = "https://khanal-nischal.com.np";
const API = "https://api.khanal-nischal.com.np";
const TOKEN = "a".repeat(64);

function setup(deployToken?: string) {
  const db = makeD1();
  // Start from an empty table: migration 0005 brings in the old Markdown
  // posts, and test/import.test.ts checks those.
  db.raw.exec("DELETE FROM posts");
  const bucket = makeR2();
  const env = {
    DB: db as any,
    PHOTOS: bucket as any,
    ALLOWED_ORIGINS: `${SITE},http://localhost:1313`,
    SITE_URL: SITE,
    SITE_REPO: "exosphere8/nischalkh-site",
    ADMIN_GITHUB_ID: "101312106",
    GITHUB_DEPLOY_TOKEN: deployToken,
  } satisfies Env;
  const waits: Promise<unknown>[] = [];
  const ctx = {
    waitUntil: (p: Promise<unknown>) => waits.push(p),
    passThroughOnException: () => undefined,
  } as unknown as ExecutionContext;
  return { db, bucket, env, ctx, waits };
}

async function signIn(db: ReturnType<typeof makeD1>, githubId = 101312106) {
  const expires = utcNow(new Date(Date.now() + 3_600_000));
  await db
    .prepare(
      "INSERT INTO admin_sessions (token_hash, github_id, expires_at)" +
        " VALUES (?, ?, ?)",
    )
    .bind(await sha256Hex(TOKEN), githubId, expires)
    .run();
}

function admin(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    raw?: BodyInit;
    type?: string;
    origin?: string;
  } = {},
) {
  const headers: Record<string, string> = {
    Origin: init.origin ?? SITE,
    Cookie: `nk_admin=${TOKEN}`,
  };
  let body: BodyInit | undefined = init.raw;
  if (init.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(init.body);
  } else if (init.type) {
    headers["Content-Type"] = init.type;
  }
  return new Request(API + path, {
    method: init.method ?? "GET",
    headers,
    body,
  });
}

const get = (path: string) =>
  new Request(API + path, { headers: { Origin: SITE } });

afterEach(() => vi.restoreAllMocks());

describe("signing in is required to write", () => {
  it("answers 401 without a session", async () => {
    const { env } = setup();
    const res = await worker.fetch(
      admin("/api/admin/posts", { method: "POST", body: { body: "Hi" } }),
      env,
    );
    expect(res.status).toBe(401);
  });

  it("refuses another website even with my cookie", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/posts", {
        method: "POST",
        body: { body: "Hi" },
        origin: "https://evil.example",
      }),
      env,
    );
    expect(res.status).toBe(403);
  });

  it("refuses an expired session", async () => {
    const { env, db } = setup();
    await db
      .prepare(
        "INSERT INTO admin_sessions (token_hash, github_id, expires_at)" +
          " VALUES (?, ?, ?)",
      )
      .bind(await sha256Hex(TOKEN), 101312106, "2020-01-01T00:00:00Z")
      .run();
    const res = await worker.fetch(admin("/api/admin/me"), env);
    expect(res.status).toBe(401);
  });

  it("refuses a session that belongs to someone else", async () => {
    const { env, db } = setup();
    await signIn(db, 42);
    const res = await worker.fetch(admin("/api/admin/me"), env);
    expect(res.status).toBe(401);
  });

  it("knows me when I am signed in, with credentials allowed", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(admin("/api/admin/me"), env);
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBe("true");
  });
});

describe("writing, reading, editing and deleting a post", () => {
  it("does the whole round trip", async () => {
    const { env, db, ctx } = setup();
    await signIn(db);

    const made = await worker.fetch(
      admin("/api/admin/posts", {
        method: "POST",
        body: { body: "KhanalChess is live!\nGo play." },
      }),
      env,
      ctx,
    );
    expect(made.status).toBe(201);
    const { post } = (await made.json()) as any;
    expect(post.slug).toBe("khanalchess-is-live-go-play");
    expect(post.url).toBe(`${SITE}/posts/khanalchess-is-live-go-play/`);
    expect(post.bodyHtml).toContain("live!<br>");
    expect(post.createdAt).toMatch(/\+05:45$/);

    const list = (await (
      await worker.fetch(get("/api/posts"), env)
    ).json()) as any;
    expect(list.posts.map((p: any) => p.slug)).toEqual([post.slug]);

    const one = await worker.fetch(get(`/api/posts/${post.slug}`), env);
    expect(one.status).toBe(200);

    const edited = await worker.fetch(
      admin(`/api/admin/posts/${post.id}`, {
        method: "PUT",
        body: { title: "KhanalChess is live", body: "Edited." },
      }),
      env,
      ctx,
    );
    const after = ((await edited.json()) as any).post;
    expect(after.slug).toBe(post.slug); // the address never changes
    expect(after.title).toBe("KhanalChess is live");

    // The editor gets what was typed: the Markdown, and no summary when
    // none was written (the public feed makes one from the text instead).
    const mine = (await (
      await worker.fetch(admin("/api/admin/posts"), env)
    ).json()) as any;
    expect(mine.posts[0].body).toBe("Edited.");
    expect(mine.posts[0].summary).toBeNull();
    const pub = (await (
      await worker.fetch(get(`/api/posts/${post.slug}`), env)
    ).json()) as any;
    expect(pub.post.summary).toBe("Edited.");

    const gone = await worker.fetch(
      admin(`/api/admin/posts/${post.id}`, { method: "DELETE" }),
      env,
      ctx,
    );
    expect(gone.status).toBe(200);
    const empty = (await (
      await worker.fetch(get("/api/posts"), env)
    ).json()) as any;
    expect(empty.posts).toEqual([]);
  });

  it("gives two posts with the same words different addresses", async () => {
    const { env, db } = setup();
    await signIn(db);
    const make = async () =>
      (
        (await (
          await worker.fetch(
            admin("/api/admin/posts", {
              method: "POST",
              body: { body: "Hello" },
            }),
            env,
          )
        ).json()) as any
      ).post.slug;
    expect(await make()).toBe("hello");
    expect(await make()).toBe("hello-2");
  });

  it("saves a post with a long first line (D1's LIKE limit)", async () => {
    const { env, db } = setup();
    await signIn(db);
    const body =
      "Played a rapid game on KhanalChess tonight and won with a knight fork";
    const make = async () => {
      const res = await worker.fetch(
        admin("/api/admin/posts", { method: "POST", body: { body } }),
        env,
      );
      expect(res.status).toBe(201);
      return ((await res.json()) as any).post.slug as string;
    };
    const first = await make();
    expect(first).toBe(
      "played-a-rapid-game-on-khanalchess-tonight-and-won-with-a",
    );
    expect(await make()).toBe(`${first}-2`);
  });

  it("names a post with no Latin letters by its date", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/posts", { method: "POST", body: { body: "नमस्ते" } }),
      env,
    );
    const { post } = (await res.json()) as any;
    expect(post.slug).toMatch(/^post-\d{8}$/);
  });

  it("refuses an empty post", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/posts", { method: "POST", body: { body: "  " } }),
      env,
    );
    expect(res.status).toBe(400);
  });

  it("shows raw HTML as text and drops unsafe links", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/posts", {
        method: "POST",
        body: {
          body:
            "<script>alert(1)</script>\n\n" +
            "[x](javascript:alert(1)) [ok](https://a.example)",
        },
      }),
      env,
    );
    const html = ((await res.json()) as any).post.bodyHtml as string;
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain('href="javascript');
    expect(html).toContain('href="https://a.example"');
  });

  it("starts the site rebuild after saving", async () => {
    const { env, db, ctx, waits } = setup("deploy-token");
    await signIn(db);
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));
    await worker.fetch(
      admin("/api/admin/posts", { method: "POST", body: { body: "Hi" } }),
      env,
      ctx,
    );
    await Promise.all(waits);
    expect(spy).toHaveBeenCalledOnce();
    const [url, init] = spy.mock.calls[0];
    expect(String(url)).toBe(
      "https://api.github.com/repos/exosphere8/nischalkh-site/actions/" +
        "workflows/deploy-site.yml/dispatches",
    );
    expect((init as RequestInit).body).toBe('{"ref":"main"}');
  });

  it("renders moved-over posts once, without hard line breaks", async () => {
    const { env, db } = setup();
    db.raw
      .prepare(
        `INSERT INTO posts
           (slug, title, body, hard_breaks, created_at, updated_at)
         VALUES ('old', 'Old post', 'one line\nsame paragraph', 0,
                 '2026-12-08T00:00:00+05:45', '2026-12-08T00:00:00+05:45')`,
      )
      .run();
    const list = (await (
      await worker.fetch(get("/api/posts"), env)
    ).json()) as any;
    expect(list.posts[0].bodyHtml).toBe("<p>one line\nsame paragraph</p>");
    const saved = db.raw.prepare("SELECT body_html FROM posts").get() as any;
    expect(saved.body_html).toBe("<p>one line\nsame paragraph</p>");
  });

  it("pages through posts with ?before=", async () => {
    const { env, db } = setup();
    for (const [slug, at] of [
      ["a", "2026-12-01T10:00:00+05:45"],
      ["b", "2026-12-02T10:00:00+05:45"],
      ["c", "2026-12-03T10:00:00+05:45"],
    ]) {
      db.raw
        .prepare(
          "INSERT INTO posts (slug, body, created_at, updated_at)" +
            " VALUES (?, 'x', ?, ?)",
        )
        .run(slug, at, at);
    }
    const first = (await (
      await worker.fetch(get("/api/posts?limit=2"), env)
    ).json()) as any;
    expect(first.posts.map((p: any) => p.slug)).toEqual(["c", "b"]);
    const second = (await (
      await worker.fetch(
        get(`/api/posts?limit=2&before=${encodeURIComponent(first.next)}`),
        env,
      )
    ).json()) as any;
    expect(second.posts.map((p: any) => p.slug)).toEqual(["a"]);
    expect(second.next).toBeNull();
  });
});

describe("photos", () => {
  const webp = new Uint8Array([
    ...new TextEncoder().encode("RIFF"),
    0,
    0,
    0,
    0,
    ...new TextEncoder().encode("WEBPVP8 "),
  ]);

  it("stores a real image and serves it to everyone", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/photos?w=1600&h=900", {
        method: "POST",
        raw: webp,
        type: "image/webp",
      }),
      env,
    );
    expect(res.status).toBe(201);
    const { photo } = (await res.json()) as any;
    expect(photo.name).toMatch(/\.webp$/);

    const served = await worker.fetch(new Request(photo.url), env);
    expect(served.status).toBe(200);
    expect(served.headers.get("Content-Type")).toBe("image/webp");
    expect(served.headers.get("Cache-Control")).toContain("immutable");
  });

  it("refuses something that only claims to be an image", async () => {
    const { env, db } = setup();
    await signIn(db);
    const res = await worker.fetch(
      admin("/api/admin/photos?w=10&h=10", {
        method: "POST",
        raw: "<svg onload=alert(1)>",
        type: "image/png",
      }),
      env,
    );
    expect(res.status).toBe(415);
  });

  it("deletes a post's photos with the post", async () => {
    const { env, db, bucket } = setup();
    await signIn(db);
    const up = await worker.fetch(
      admin("/api/admin/photos?w=10&h=10", {
        method: "POST",
        raw: webp,
        type: "image/webp",
      }),
      env,
    );
    const { photo } = (await up.json()) as any;
    const made = await worker.fetch(
      admin("/api/admin/posts", {
        method: "POST",
        body: {
          body: "",
          photos: [{ name: photo.name, alt: "Board", width: 10, height: 10 }],
        },
      }),
      env,
    );
    const { post } = (await made.json()) as any;
    expect(post.photos[0].alt).toBe("Board");
    expect(bucket.store.size).toBe(1);
    await worker.fetch(
      admin(`/api/admin/posts/${post.id}`, { method: "DELETE" }),
      env,
    );
    expect(bucket.store.size).toBe(0);
  });

  it("answers 404 for a name that is not a photo", async () => {
    const { env } = setup();
    const res = await worker.fetch(
      new Request(`${API}/api/photos/..%2Fsecret`),
      env,
    );
    expect(res.status).toBe(404);
  });
});
