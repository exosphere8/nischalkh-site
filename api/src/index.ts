// nischalkh-api: saves service requests and feedback from khanal-nischal.com.np
// into D1.
//
//   GET  /api/health    -> {"ok": true} when the database answers
//   POST /api/inquiry   -> saves one service request, answers 201 or 400
//   POST /api/feedback  -> saves one piece of feedback, answers 201 or 400
//
// Spam protection: a hidden "website" field that people never fill in,
// plus Cloudflare Turnstile when TURNSTILE_SECRET is set.

import { validateFeedback, validateInquiry } from "./validate";

export interface Env {
  DB: D1Database;
  ALLOWED_ORIGINS: string;
  TURNSTILE_SECRET?: string;
}

const TURNSTILE_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function corsHeaders(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
  if (!allowed.includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function json(
  data: unknown,
  status: number,
  extra: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}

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

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(request, env),
      });
    }

    if (pathname === "/api/health" && request.method === "GET") {
      try {
        await env.DB.prepare("SELECT 1").first();
        return json({ ok: true }, 200, corsHeaders(request, env));
      } catch {
        return json({ ok: false }, 503, corsHeaders(request, env));
      }
    }

    const save = FORMS[pathname];
    if (save) {
      if (request.method !== "POST") {
        return json({ ok: false, error: "Use POST." }, 405, {
          Allow: "POST, OPTIONS",
        });
      }
      try {
        return await handleForm(request, env, save);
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
    }

    return json({ ok: false, error: "Not found." }, 404);
  },
} satisfies ExportedHandler<Env>;
