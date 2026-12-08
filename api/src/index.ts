// nischalkh-api: saves service requests from nischalkh.com.np into D1.
//
//   GET  /api/health   -> {"ok": true} when the database answers
//   POST /api/inquiry  -> saves one request, answers 201 or 400
//
// Spam protection: a hidden "website" field that people never fill in,
// plus Cloudflare Turnstile when TURNSTILE_SECRET is set.

import { validateInquiry } from "./validate";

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

async function saveInquiry(request: Request, env: Env): Promise<Response> {
  const cors = corsHeaders(request, env);

  // Only the website itself may send requests.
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

  const result = validateInquiry(body);
  if (!result.ok) {
    return json({ ok: false, errors: result.errors }, 400, cors);
  }

  const i = result.inquiry;
  const country = (request.cf?.country as string | undefined) ?? null;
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

  return json({ ok: true, id: row?.id }, 201, cors);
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

    if (pathname === "/api/inquiry") {
      if (request.method !== "POST") {
        return json({ ok: false, error: "Use POST." }, 405, {
          Allow: "POST, OPTIONS",
        });
      }
      try {
        return await saveInquiry(request, env);
      } catch (err) {
        console.error("inquiry failed", err);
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
