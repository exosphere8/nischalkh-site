// Sign in with GitHub, for the admin page only (docs/posts-decision.md).
//
//   GET  /auth/github/login     -> sends me to GitHub with a random state
//   GET  /auth/github/callback  -> checks the state, asks GitHub who I am,
//                                  and opens a session if it is my account
//   POST /auth/logout           -> ends the session
//
// Only one GitHub account gets in, matched by its numeric user id. The
// session cookie holds a random value; the database keeps only its SHA-256.

import type { Env } from "./http";
import {
  cookie,
  escapeHtml,
  json,
  randomHex,
  readCookie,
  sha256Hex,
  utcNow,
} from "./http";

export const SESSION_COOKIE = "nk_admin";
const STATE_COOKIE = "nk_oauth_state";
const STATE_PATH = "/auth/github";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

const AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const USER_URL = "https://api.github.com/user";

function page(status: number, message: string): Response {
  return new Response(
    `<!doctype html><meta charset="utf-8"><title>Sign in</title>` +
      `<p style="font:1.1rem system-ui;margin:3rem">${escapeHtml(message)}</p>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}

function callbackUrl(request: Request): string {
  return `${new URL(request.url).origin}${STATE_PATH}/callback`;
}

export function startLogin(request: Request, env: Env): Response {
  if (!env.GITHUB_CLIENT_ID) {
    return page(503, "GitHub sign-in is not set up yet.");
  }
  const state = randomHex(16);
  const to = new URL(AUTHORIZE_URL);
  to.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
  to.searchParams.set("redirect_uri", callbackUrl(request));
  to.searchParams.set("state", state);
  to.searchParams.set("allow_signup", "false");
  return new Response(null, {
    status: 302,
    headers: {
      Location: to.href,
      "Set-Cookie": cookie(STATE_COOKIE, state, 600, STATE_PATH),
    },
  });
}

export async function finishLogin(
  request: Request,
  env: Env,
  ctx?: ExecutionContext,
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const state = params.get("state");
  const code = params.get("code");
  const expected = readCookie(request, STATE_COOKIE);
  if (!state || !code || !expected || state !== expected) {
    return page(400, "That sign-in link is old or broken. Please try again.");
  }
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return page(503, "GitHub sign-in is not set up yet.");
  }

  const tokenRes = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: callbackUrl(request),
    }),
  });
  const token = ((await tokenRes.json()) as { access_token?: string })
    .access_token;
  if (!token) return page(400, "GitHub did not accept the sign-in.");

  const userRes = await fetch(USER_URL, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "nischalkh-api",
    },
  });
  const user = (await userRes.json()) as { id?: number };

  // We only needed to know who signed in. Hand the token back to GitHub.
  const revoke = fetch(
    `https://api.github.com/applications/${env.GITHUB_CLIENT_ID}/token`,
    {
      method: "DELETE",
      headers: {
        Authorization:
          "Basic " +
          btoa(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`),
        Accept: "application/vnd.github+json",
        "User-Agent": "nischalkh-api",
      },
      body: JSON.stringify({ access_token: token }),
    },
  ).catch(() => undefined);
  if (ctx) ctx.waitUntil(revoke);

  const clearState = cookie(STATE_COOKIE, "", 0, STATE_PATH);
  if (user.id === undefined || String(user.id) !== env.ADMIN_GITHUB_ID) {
    const res = page(403, "This page is only for Nischal.");
    res.headers.append("Set-Cookie", clearState);
    return res;
  }

  const session = randomHex(32);
  const expires = utcNow(new Date(Date.now() + SESSION_SECONDS * 1000));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM admin_sessions WHERE expires_at < ?").bind(
      utcNow(),
    ),
    env.DB.prepare(
      `INSERT INTO admin_sessions (token_hash, github_id, expires_at)
       VALUES (?, ?, ?)`,
    ).bind(await sha256Hex(session), user.id, expires),
  ]);

  const headers = new Headers({
    Location: `${env.SITE_URL.replace(/\/$/, "")}/unicorn-world/`,
  });
  headers.append(
    "Set-Cookie",
    cookie(SESSION_COOKIE, session, SESSION_SECONDS),
  );
  headers.append("Set-Cookie", clearState);
  return new Response(null, { status: 302, headers });
}

export async function currentAdmin(
  request: Request,
  env: Env,
): Promise<{ githubId: number } | null> {
  const session = readCookie(request, SESSION_COOKIE);
  if (!session || !/^[0-9a-f]{64}$/.test(session)) return null;
  const row = await env.DB.prepare(
    `SELECT github_id FROM admin_sessions
     WHERE token_hash = ? AND expires_at > ?`,
  )
    .bind(await sha256Hex(session), utcNow())
    .first<{ github_id: number }>();
  if (!row || String(row.github_id) !== env.ADMIN_GITHUB_ID) return null;
  return { githubId: row.github_id };
}

export async function logout(
  request: Request,
  env: Env,
  cors: Record<string, string>,
): Promise<Response> {
  const session = readCookie(request, SESSION_COOKIE);
  if (session) {
    await env.DB.prepare("DELETE FROM admin_sessions WHERE token_hash = ?")
      .bind(await sha256Hex(session))
      .run();
  }
  return json({ ok: true }, 200, {
    ...cors,
    "Set-Cookie": cookie(SESSION_COOKIE, "", 0),
  });
}
