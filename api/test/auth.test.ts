import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { type Env } from "../src/index";
import { makeD1, makeR2 } from "./support/d1";

const API = "https://api.khanal-nischal.com.np";

function setup() {
  const db = makeD1();
  const env = {
    DB: db as any,
    PHOTOS: makeR2() as any,
    ALLOWED_ORIGINS: "https://khanal-nischal.com.np",
    SITE_URL: "https://khanal-nischal.com.np",
    SITE_REPO: "exosphere8/nischalkh-site",
    ADMIN_GITHUB_ID: "101312106",
    GITHUB_CLIENT_ID: "client-id",
    GITHUB_CLIENT_SECRET: "client-secret",
  } satisfies Env;
  return { db, env };
}

function githubSays(userId: number) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.startsWith("https://github.com/login/oauth/access_token")) {
      return Response.json({ access_token: "gho_test" });
    }
    if (url === "https://api.github.com/user") {
      return Response.json({ id: userId, login: "someone" });
    }
    return new Response(null, { status: 204 }); // token revoke
  });
}

function callback(state: string, cookieState = state) {
  return new Request(`${API}/auth/github/callback?code=abc&state=${state}`, {
    headers: { Cookie: `nk_oauth_state=${cookieState}` },
  });
}

afterEach(() => vi.restoreAllMocks());

describe("GitHub sign-in", () => {
  it("sends me to GitHub with a state cookie", async () => {
    const { env } = setup();
    const res = await worker.fetch(
      new Request(`${API}/auth/github/login`),
      env,
    );
    expect(res.status).toBe(302);
    const to = new URL(res.headers.get("Location")!);
    expect(to.hostname).toBe("github.com");
    expect(to.searchParams.get("redirect_uri")).toBe(
      `${API}/auth/github/callback`,
    );
    const state = to.searchParams.get("state")!;
    expect(res.headers.get("Set-Cookie")).toContain(`nk_oauth_state=${state}`);
    expect(res.headers.get("Set-Cookie")).toContain("HttpOnly; Secure");
  });

  it("refuses a callback whose state does not match", async () => {
    const { env } = setup();
    const spy = githubSays(101312106);
    const res = await worker.fetch(callback("aaa", "bbb"), env);
    expect(res.status).toBe(400);
    expect(spy).not.toHaveBeenCalled();
  });

  it("opens a session for my account and stores only a hash", async () => {
    const { env, db } = setup();
    githubSays(101312106);
    const res = await worker.fetch(callback("s1"), env);
    expect(res.status).toBe(302);
    expect(res.headers.get("Location")).toBe(
      "https://khanal-nischal.com.np/unicorn-world/",
    );
    const cookies = res.headers.getSetCookie();
    const session = cookies
      .find((c) => c.startsWith("nk_admin="))!
      .split(";")[0]
      .slice("nk_admin=".length);
    expect(session).toMatch(/^[0-9a-f]{64}$/);
    const row = db.raw
      .prepare("SELECT token_hash FROM admin_sessions")
      .get() as any;
    expect(row.token_hash).not.toBe(session);

    const me = await worker.fetch(
      new Request(`${API}/api/admin/me`, {
        headers: {
          Origin: "https://khanal-nischal.com.np",
          Cookie: `nk_admin=${session}`,
        },
      }),
      env,
    );
    expect(me.status).toBe(200);
  });

  it("keeps everyone else out", async () => {
    const { env, db } = setup();
    githubSays(42);
    const res = await worker.fetch(callback("s1"), env);
    expect(res.status).toBe(403);
    expect(
      db.raw.prepare("SELECT COUNT(*) AS n FROM admin_sessions").get(),
    ).toEqual({ n: 0 });
  });

  it("signs out", async () => {
    const { env, db } = setup();
    githubSays(101312106);
    const res = await worker.fetch(callback("s1"), env);
    const session = res.headers
      .getSetCookie()
      .find((c) => c.startsWith("nk_admin="))!
      .split(";")[0];
    const out = await worker.fetch(
      new Request(`${API}/auth/logout`, {
        method: "POST",
        headers: { Origin: "https://khanal-nischal.com.np", Cookie: session },
      }),
      env,
    );
    expect(out.status).toBe(200);
    expect(out.headers.get("Set-Cookie")).toContain("Max-Age=0");
    expect(
      db.raw.prepare("SELECT COUNT(*) AS n FROM admin_sessions").get(),
    ).toEqual({ n: 0 });
  });
});
