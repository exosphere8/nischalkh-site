// nischalkh-api: the forms and the posts of khanal-nischal.com.np, in D1.
//
//   GET  /api/health    -> {"ok": true} when the database answers
//   POST /api/inquiry   -> saves one service request, answers 201 or 400
//   POST /api/feedback  -> saves one piece of feedback, answers 201 or 400
//   /api/posts, /api/photos, /api/admin/... -> posts (see posts.ts)
//   /auth/...           -> GitHub sign-in for the admin page (see auth.ts)
//
// Spam protection for the forms: a hidden "website" field that people never
// fill in, plus Cloudflare Turnstile when TURNSTILE_SECRET is set.

import { currentAdmin, finishLogin, logout, startLogin } from "./auth";
import { corsHeaders, json, type Env } from "./http";
import {
  adminList,
  createPost,
  deletePost,
  getPost,
  linkPreview,
  listPosts,
  servePhoto,
  updatePost,
  uploadPhoto,
  validatePost,
} from "./posts";
import { requestRebuild } from "./rebuild";
import { validateFeedback, validateInquiry } from "./validate";

export type { Env };

const TURNSTILE_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

async function passesTurnstile(
  token: unknown,
  request: Request,
  env: Env,
): Promise<boolean> {
  if (!env.TURNSTILE_SECRET) return true; // not switched on yet
  if (typeof token !== "string" || !token) return false;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", token);
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) form.append("remoteip", ip);
  const res = await fetch(TURNSTILE_URL, { method: "POST", body: form });
  const outcome = (await res.json()) as { success?: boolean };
  return outcome.success === true;
}

// Writes one validated form into the database and returns the new row id.
type Saver = (
  body: Record<string, unknown>,
  env: Env,
  country: string | null,
) => Promise<{ errors: Record<string, string> } | { id: number | undefined }>;

const saveInquiry: Saver = async (body, env, country) => {
  const result = validateInquiry(body);
  if (!result.ok) return { errors: result.errors };
  const i = result.inquiry;
  const row = await env.DB.prepare(
    `INSERT INTO inquiries
       (service, name, email, phone, budget, deadline, message, country)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     RETURNING id`,
  )
    .bind(
      i.service,
      i.name,
      i.email,
      i.phone,
      i.budget,
      i.deadline,
      i.message,
      country,
    )
    .first<{ id: number }>();
  return { id: row?.id };
};

const saveFeedback: Saver = async (body, env, country) => {
  const result = validateFeedback(body);
  if (!result.ok) return { errors: result.errors };
  const f = result.feedback;
  const row = await env.DB.prepare(
    `INSERT INTO feedback (about, stars, name, email, message, country)
     VALUES (?, ?, ?, ?, ?, ?)
     RETURNING id`,
  )
    .bind(f.about, f.stars, f.name, f.email, f.message, country)
    .first<{ id: number }>();
  return { id: row?.id };
};

const FORMS: Record<string, Saver> = {
  "/api/inquiry": saveInquiry,
  "/api/feedback": saveFeedback,
};

// The checks every form goes through before it is saved.
async function handleForm(
  request: Request,
  env: Env,
  save: Saver,
): Promise<Response> {
  const cors = corsHeaders(request, env);

  // Only the website itself may send forms.
  if (!cors["Access-Control-Allow-Origin"]) {
    return json(
      { ok: false, error: "Requests must come from the website." },
      403,
    );
  }

  if (
    !(request.headers.get("Content-Type") ?? "").includes("application/json")
  ) {
    return json({ ok: false, error: "Send the form as JSON." }, 415, cors);
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json(
      { ok: false, error: "The form data could not be read." },
      400,
      cors,
    );
  }

  // Bots fill in every field, including the hidden one. Pretend it worked
  // so they don't learn anything, but save nothing.
  if (typeof body.website === "string" && body.website.trim() !== "") {
    return json({ ok: true }, 201, cors);
  }

  if (!(await passesTurnstile(body.turnstileToken, request, env))) {
    return json(
      {
        ok: false,
        error: "The spam check failed. Reload the page and try again.",
      },
      403,
      cors,
    );
  }

  const country = (request.cf?.country as string | undefined) ?? null;
  const saved = await save(body, env, country);
  if ("errors" in saved) {
    return json({ ok: false, errors: saved.errors }, 400, cors);
  }
  return json({ ok: true, id: saved.id }, 201, cors);
}

async function readJson(
  request: Request,
): Promise<Record<string, unknown> | null> {
  if (
    !(request.headers.get("Content-Type") ?? "").includes("application/json")
  ) {
    return null;
  }
  try {
    const body = await request.json();
    return body && typeof body === "object"
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

// Everything under /api/admin/: only from the website, only when signed in.
async function handleAdmin(
  request: Request,
  env: Env,
  ctx: ExecutionContext | undefined,
  pathname: string,
): Promise<Response> {
  const cors = corsHeaders(request, env);
  if (!cors["Access-Control-Allow-Origin"]) {
    return json(
      { ok: false, error: "Requests must come from the website." },
      403,
    );
  }
  const admin = await currentAdmin(request, env);
  if (!admin) return json({ ok: false, error: "Please sign in." }, 401, cors);

  const rebuild = () => {
    const job = requestRebuild(env).catch((err) => {
      console.error("rebuild failed", err);
      return false;
    });
    if (ctx) ctx.waitUntil(job);
  };
  const method = request.method;

  if (pathname === "/api/admin/me" && method === "GET") {
    return json({ ok: true, githubId: admin.githubId }, 200, cors);
  }
  if (pathname === "/api/admin/posts" && method === "GET") {
    return adminList(request, env, cors);
  }
  if (pathname === "/api/admin/photos" && method === "POST") {
    return uploadPhoto(request, env, cors);
  }

  const needsJson =
    (pathname === "/api/admin/posts" && method === "POST") ||
    pathname === "/api/admin/link-preview" ||
    (/^\/api\/admin\/posts\/\d+$/.test(pathname) && method === "PUT");
  let body: Record<string, unknown> | null = null;
  if (needsJson) {
    body = await readJson(request);
    if (!body) {
      return json({ ok: false, error: "Send JSON." }, 415, cors);
    }
  }

  if (pathname === "/api/admin/link-preview" && method === "POST") {
    return linkPreview(body!, cors);
  }
  if (pathname === "/api/admin/posts" && method === "POST") {
    const checked = validatePost(body!);
    if (!checked.ok) {
      return json({ ok: false, errors: checked.errors }, 400, cors);
    }
    const res = await createPost(request, env, checked.value, cors);
    rebuild();
    return res;
  }
  const one = /^\/api\/admin\/posts\/(\d+)$/.exec(pathname);
  if (one && method === "PUT") {
    const checked = validatePost(body!);
    if (!checked.ok) {
      return json({ ok: false, errors: checked.errors }, 400, cors);
    }
    const res = await updatePost(
      request,
      env,
      Number(one[1]),
      checked.value,
      cors,
    );
    if (res.ok) rebuild();
    return res;
  }
  if (one && method === "DELETE") {
    const res = await deletePost(env, Number(one[1]), cors);
    if (res.ok) rebuild();
    return res;
  }
  return json({ ok: false, error: "Not found." }, 404, cors);
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx?: ExecutionContext,
  ): Promise<Response> {
    const { pathname } = new URL(request.url);
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request, env),
      });
    }

    try {
      if (pathname === "/api/health" && method === "GET") {
        try {
          await env.DB.prepare("SELECT 1").first();
          return json({ ok: true }, 200, corsHeaders(request, env));
        } catch {
          return json({ ok: false }, 503, corsHeaders(request, env));
        }
      }

      const save = FORMS[pathname];
      if (save) {
        if (method !== "POST") {
          return json({ ok: false, error: "Use POST." }, 405, {
            Allow: "POST, OPTIONS",
          });
        }
        return await handleForm(request, env, save);
      }

      if (pathname === "/api/posts" && method === "GET") {
        return await listPosts(request, env, corsHeaders(request, env));
      }
      const slug = /^\/api\/posts\/([a-z0-9-]{1,80})$/.exec(pathname);
      if (slug && method === "GET") {
        return await getPost(request, env, slug[1], corsHeaders(request, env));
      }
      const photo = /^\/api\/photos\/([^/]+)$/.exec(pathname);
      if (photo && method === "GET") {
        return await servePhoto(env, photo[1]);
      }

      if (pathname === "/auth/github/login" && method === "GET") {
        return startLogin(request, env);
      }
      if (pathname === "/auth/github/callback" && method === "GET") {
        return await finishLogin(request, env, ctx);
      }
      if (pathname === "/auth/logout" && method === "POST") {
        const cors = corsHeaders(request, env);
        if (!cors["Access-Control-Allow-Origin"]) {
          return json(
            { ok: false, error: "Requests must come from the website." },
            403,
          );
        }
        return await logout(request, env, cors);
      }

      if (pathname.startsWith("/api/admin/")) {
        return await handleAdmin(request, env, ctx, pathname);
      }
    } catch (err) {
      console.error(pathname, "failed", err);
      return json(
        {
          ok: false,
          error: "Something broke on the server. Please email me instead.",
        },
        500,
        corsHeaders(request, env),
      );
    }

    return json({ ok: false, error: "Not found." }, 404);
  },
} satisfies ExportedHandler<Env>;
