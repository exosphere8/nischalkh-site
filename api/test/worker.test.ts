import { describe, expect, it, vi } from "vitest";
import worker, { type Env } from "../src/index";

// A pretend D1 database that remembers what was inserted.
function fakeDb() {
  const saved: unknown[][] = [];
  const db = {
    saved,
    prepare: () => ({
      bind: (...values: unknown[]) => ({
        first: async () => {
          saved.push(values);
          return { id: saved.length };
        },
      }),
      first: async () => ({ 1: 1 }),
    }),
  };
  return db;
}

function env(db = fakeDb(), secret?: string): Env & { DB: any } {
  return {
    DB: db as any,
    PHOTOS: {} as any,
    ALLOWED_ORIGINS: "https://khanal-nischal.com.np,http://localhost:1313",
    SITE_URL: "https://khanal-nischal.com.np",
    SITE_REPO: "exosphere8/nischalkh-site",
    ADMIN_GITHUB_ID: "101312106",
    TURNSTILE_SECRET: secret,
  };
}

const body = {
  service: "Tutoring",
  name: "Ram",
  email: "ram@example.com",
  message: "IB maths help, please.",
};

function post(
  data: unknown,
  origin = "https://khanal-nischal.com.np",
  path = "/api/inquiry",
) {
  return new Request("https://api.test" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify(data),
  });
}

describe("POST /api/inquiry", () => {
  it("saves a valid request", async () => {
    const e = env();
    const res = await worker.fetch(post(body), e);
    expect(res.status).toBe(201);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://khanal-nischal.com.np",
    );
    expect(e.DB.saved).toHaveLength(1);
  });

  it("refuses other websites", async () => {
    const e = env();
    const res = await worker.fetch(post(body, "https://evil.example"), e);
    expect(res.status).toBe(403);
    expect(e.DB.saved).toHaveLength(0);
  });

  it("answers 400 with field errors", async () => {
    const res = await worker.fetch(post({ service: "Tutoring" }), env());
    expect(res.status).toBe(400);
    const data = (await res.json()) as { errors: Record<string, string> };
    expect(data.errors.email).toBeDefined();
  });

  it("quietly drops bots that fill the hidden field", async () => {
    const e = env();
    const res = await worker.fetch(post({ ...body, website: "spam.biz" }), e);
    expect(res.status).toBe(201);
    expect(e.DB.saved).toHaveLength(0);
  });

  it("requires a Turnstile token once the secret is set", async () => {
    const e = env(fakeDb(), "secret");
    const res = await worker.fetch(post(body), e);
    expect(res.status).toBe(403);
  });

  it("accepts a token that Turnstile approves", async () => {
    const spy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(JSON.stringify({ success: true })));
    const e = env(fakeDb(), "secret");
    const res = await worker.fetch(post({ ...body, turnstileToken: "t" }), e);
    expect(res.status).toBe(201);
    spy.mockRestore();
  });
});

describe("POST /api/feedback", () => {
  it("saves anonymous feedback", async () => {
    const e = env();
    const res = await worker.fetch(
      post(
        { about: "work", stars: 5, message: "Clear lessons." },
        undefined,
        "/api/feedback",
      ),
      e,
    );
    expect(res.status).toBe(201);
    expect(e.DB.saved).toHaveLength(1);
  });

  it("answers 400 when the topic is missing", async () => {
    const res = await worker.fetch(
      post({ message: "Hi" }, undefined, "/api/feedback"),
      env(),
    );
    expect(res.status).toBe(400);
  });

  it("refuses other websites", async () => {
    const e = env();
    const res = await worker.fetch(
      post(
        { about: "work", message: "x" },
        "https://evil.example",
        "/api/feedback",
      ),
      e,
    );
    expect(res.status).toBe(403);
    expect(e.DB.saved).toHaveLength(0);
  });
});

describe("other routes", () => {
  it("GET /api/health reports ok", async () => {
    const res = await worker.fetch(
      new Request("https://api.test/api/health"),
      env(),
    );
    expect(res.status).toBe(200);
  });

  it("answers CORS preflight for the website", async () => {
    const res = await worker.fetch(
      new Request("https://api.test/api/inquiry", {
        method: "OPTIONS",
        headers: { Origin: "http://localhost:1313" },
      }),
      env(),
    );
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(
      "http://localhost:1313",
    );
  });

  it("answers 404 for unknown paths", async () => {
    const res = await worker.fetch(new Request("https://api.test/x"), env());
    expect(res.status).toBe(404);
  });
});
