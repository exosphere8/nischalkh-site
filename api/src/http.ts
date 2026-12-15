// Small helpers shared by every route: JSON answers, CORS for the website,
// cookies and random tokens.

export interface Env {
  DB: D1Database;
  PHOTOS: KVNamespace;
  ALLOWED_ORIGINS: string;
  SITE_URL: string;
  SITE_REPO: string;
  ADMIN_GITHUB_ID: string;
  TURNSTILE_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  GITHUB_DEPLOY_TOKEN?: string;
}

export function json(
  data: unknown,
  status: number,
  extra: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...extra },
  });
}

export function allowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = env.ALLOWED_ORIGINS.split(",").map((o) => o.trim());
  return allowed.includes(origin) ? origin : null;
}

// CORS for the website only. Credentials are allowed so the admin page can
// send its sign-in cookie; the forms simply don't use it.
export function corsHeaders(
  request: Request,
  env: Env,
): Record<string, string> {
  const origin = allowedOrigin(request, env);
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

export function cookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  path = "/",
): string {
  return (
    `${name}=${value}; Path=${path}; Max-Age=${maxAgeSeconds}; ` +
    "HttpOnly; Secure; SameSite=Lax"
  );
}

export function randomHex(bytes: number): string {
  const buf = crypto.getRandomValues(new Uint8Array(bytes));
  return [...buf].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(text),
  );
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// Times in the posts table are written in Nepal time (+05:45, no daylight
// saving), so they sort as text and show the date I posted on.
export function nepalNow(date = new Date()): string {
  const shifted = new Date(date.getTime() + 345 * 60_000);
  return shifted.toISOString().slice(0, 19) + "+05:45";
}

export function utcNow(date = new Date()): string {
  return date.toISOString().slice(0, 19) + "Z";
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
