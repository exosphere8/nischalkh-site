// Posts for the Posts tab (docs/posts-decision.md).
//
// Everyone:
//   GET    /api/posts              -> newest first; ?limit=, ?before=, ?all=1
//   GET    /api/posts/{slug}       -> one post
//   GET    /api/photos/{name}      -> one photo
// Me only (see auth.ts):
//   GET    /api/admin/posts        -> every post, with its Markdown
//   POST   /api/admin/posts        -> write a post
//   PUT    /api/admin/posts/{id}   -> edit a post (its address never changes)
//   DELETE /api/admin/posts/{id}   -> delete a post and its photos
//   POST   /api/admin/photos       -> upload one photo (?w=&h= its size)
//   POST   /api/admin/link-preview -> the card for a link, before posting

import type { Env } from "./http";
import { json, nepalNow } from "./http";
import { fetchLinkCard, isWebUrl, type LinkCard } from "./links";
import { plainText, renderMarkdown } from "./markdown";
import {
  deletePhoto,
  loadPhoto,
  MAX_PHOTO_BYTES,
  newPhotoName,
  PHOTO_NAME,
  photoUrl,
  savePhoto,
  sniffImage,
} from "./photos";

const MAX_BODY = 20_000;
const MAX_PHOTOS = 10;
const PAGE_SIZE = 20;

interface StoredPhoto {
  name: string;
  alt: string;
  width: number;
  height: number;
}

interface PostRow {
  id: number;
  slug: string;
  title: string | null;
  summary: string | null;
  body: string;
  body_html: string | null;
  hard_breaks: number;
  photos: string;
  link_url: string | null;
  link_title: string | null;
  link_description: string | null;
  link_image: string | null;
  link_site: string | null;
  created_at: string;
  updated_at: string;
}

export interface PostInput {
  title: string | null;
  summary: string | null;
  body: string;
  photos: StoredPhoto[];
  link: LinkCard | null;
}

type Result<T> =
  | { ok: true; value: T }
  | { ok: false; errors: Record<string, string> };

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t ? t.slice(0, max) : null;
}

export function validatePost(raw: Record<string, unknown>): Result<PostInput> {
  const errors: Record<string, string> = {};
  const body =
    typeof raw.body === "string" ? raw.body.replace(/\r\n/g, "\n") : "";
  if (body.length > MAX_BODY) errors.body = "The post is too long.";

  const photos: StoredPhoto[] = [];
  const rawPhotos = Array.isArray(raw.photos) ? raw.photos : [];
  if (rawPhotos.length > MAX_PHOTOS) {
    errors.photos = `At most ${MAX_PHOTOS} photos in one post.`;
  }
  for (const p of rawPhotos.slice(0, MAX_PHOTOS)) {
    const photo = p as Record<string, unknown>;
    const name = String(photo?.name ?? "");
    const width = Number(photo?.width);
    const height = Number(photo?.height);
    if (
      !PHOTO_NAME.test(name) ||
      !Number.isInteger(width) ||
      !Number.isInteger(height) ||
      width < 1 ||
      height < 1 ||
      width > 10_000 ||
      height > 10_000
    ) {
      errors.photos = "One of the photos is not valid.";
      break;
    }
    photos.push({ name, alt: text(photo.alt, 300) ?? "", width, height });
  }

  let link: LinkCard | null = null;
  if (raw.link !== null && raw.link !== undefined) {
    const l = raw.link as Record<string, unknown>;
    if (!isWebUrl(l?.url)) {
      errors.link = "The link must start with http:// or https://.";
    } else {
      const image = text(l.image, 2000);
      link = {
        url: l.url,
        title: text(l.title, 200) ?? new URL(l.url).hostname,
        description: text(l.description, 300),
        image: image && image.startsWith("https://") ? image : null,
        site: text(l.site, 80) ?? new URL(l.url).hostname,
      };
    }
  }

  if (!body.trim() && photos.length === 0 && !link) {
    errors.body = "Write something, or add a photo or a link.";
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      title: text(raw.title, 150),
      summary: text(raw.summary, 300),
      body,
      photos,
      link,
    },
  };
}

export function slugify(source: string): string {
  const full = source
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (full.length <= 60) return full;
  // Too long: stop at the last whole word that fits in 60 letters.
  const lastBreak = full.slice(0, 61).lastIndexOf("-");
  return lastBreak > 0 ? full.slice(0, lastBreak) : full.slice(0, 60);
}

async function uniqueSlug(env: Env, input: PostInput): Promise<string> {
  const words = plainText(input.body, 80).replace(/…$/, "");
  let base = slugify(input.title ?? words);
  if (!base) base = `post-${nepalNow().slice(0, 10).replace(/-/g, "")}`;
  // The address and any taken "-2", "-3" versions. These all sort between
  // "<base>-" and "<base>." ("." comes right after "-"). Not LIKE: D1
  // refuses LIKE patterns over 50 bytes, and an address can be 60.
  const taken = await env.DB.prepare(
    "SELECT slug FROM posts WHERE slug = ? OR (slug >= ? AND slug < ?)",
  )
    .bind(base, `${base}-`, `${base}.`)
    .all<{ slug: string }>();
  const used = new Set(taken.results.map((r) => r.slug));
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
  }
}

function photosOf(row: PostRow): StoredPhoto[] {
  try {
    const list = JSON.parse(row.photos);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

// Posts moved over from Markdown files have no HTML yet; render them once
// and keep the result.
async function withHtml(env: Env, rows: PostRow[]): Promise<PostRow[]> {
  const missing = rows.filter((r) => r.body_html === null);
  if (missing.length) {
    const updates = missing.map((r) => {
      r.body_html = renderMarkdown(r.body, env.SITE_URL, r.hard_breaks === 1);
      return env.DB.prepare("UPDATE posts SET body_html = ? WHERE id = ?").bind(
        r.body_html,
        r.id,
      );
    });
    await env.DB.batch(updates);
  }
  return rows;
}

function publicPost(row: PostRow, env: Env, apiOrigin: string) {
  const html = row.body_html ?? "";
  return {
    id: row.id,
    slug: row.slug,
    url: `${env.SITE_URL.replace(/\/$/, "")}/posts/${row.slug}/`,
    title: row.title,
    summary: row.summary ?? plainText(html, 200),
    bodyHtml: html,
    photos: photosOf(row).map((p) => ({
      url: photoUrl(apiOrigin, p.name),
      alt: p.alt,
      width: p.width,
      height: p.height,
    })),
    link: row.link_url
      ? {
          url: row.link_url,
          title: row.link_title ?? row.link_url,
          description: row.link_description,
          image: row.link_image,
          site: row.link_site ?? new URL(row.link_url).hostname,
        }
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const NO_CACHE = { "Cache-Control": "no-cache" };

export async function listPosts(
  request: Request,
  env: Env,
  cors: Record<string, string>,
): Promise<Response> {
  const url = new URL(request.url);
  const all = url.searchParams.get("all") === "1";
  const before = url.searchParams.get("before");
  const asked = Number(url.searchParams.get("limit") ?? PAGE_SIZE);
  const limit = all
    ? 1000
    : Math.min(Math.max(Number.isInteger(asked) ? asked : PAGE_SIZE, 1), 50);
  const rows = await env.DB.prepare(
    `SELECT * FROM posts
     WHERE (?1 IS NULL OR created_at < ?1)
     ORDER BY created_at DESC, id DESC
     LIMIT ?2`,
  )
    .bind(before, limit)
    .all<PostRow>();
  const posts = (await withHtml(env, rows.results)).map((r) =>
    publicPost(r, env, url.origin),
  );
  const next =
    !all && posts.length === limit ? posts[posts.length - 1].createdAt : null;
  return json({ ok: true, posts, next }, 200, { ...cors, ...NO_CACHE });
}

export async function getPost(
  request: Request,
  env: Env,
  slug: string,
  cors: Record<string, string>,
): Promise<Response> {
  const row = await env.DB.prepare("SELECT * FROM posts WHERE slug = ?")
    .bind(slug)
    .first<PostRow>();
  if (!row) return json({ ok: false, error: "No such post." }, 404, cors);
  const [ready] = await withHtml(env, [row]);
  return json(
    { ok: true, post: publicPost(ready, env, new URL(request.url).origin) },
    200,
    { ...cors, ...NO_CACHE },
  );
}

export async function servePhoto(env: Env, name: string): Promise<Response> {
  if (!PHOTO_NAME.test(name)) {
    return json({ ok: false, error: "No such photo." }, 404);
  }
  const photo = await loadPhoto(env, name);
  if (!photo) return json({ ok: false, error: "No such photo." }, 404);
  return new Response(photo.body, {
    headers: {
      "Content-Type": photo.type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// ---------- admin ----------

export async function adminList(
  request: Request,
  env: Env,
  cors: Record<string, string>,
): Promise<Response> {
  const rows = await env.DB.prepare(
    "SELECT * FROM posts ORDER BY created_at DESC, id DESC",
  ).all<PostRow>();
  const origin = new URL(request.url).origin;
  // The editor needs what I actually wrote: the Markdown, the photo names
  // and the summary as typed (null when the feed makes one from the text).
  const posts = (await withHtml(env, rows.results)).map((r) => ({
    ...publicPost(r, env, origin),
    summary: r.summary,
    body: r.body,
    photos: photosOf(r).map((p) => ({ ...p, url: photoUrl(origin, p.name) })),
  }));
  return json({ ok: true, posts }, 200, cors);
}

export async function createPost(
  request: Request,
  env: Env,
  input: PostInput,
  cors: Record<string, string>,
): Promise<Response> {
  const now = nepalNow();
  const slug = await uniqueSlug(env, input);
  const html = renderMarkdown(input.body, env.SITE_URL, true);
  const row = await env.DB.prepare(
    `INSERT INTO posts
       (slug, title, summary, body, body_html, hard_breaks, photos,
        link_url, link_title, link_description, link_image, link_site,
        created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?)
     RETURNING *`,
  )
    .bind(
      slug,
      input.title,
      input.summary,
      input.body,
      html,
      JSON.stringify(input.photos),
      input.link?.url ?? null,
      input.link?.title ?? null,
      input.link?.description ?? null,
      input.link?.image ?? null,
      input.link?.site ?? null,
      now,
      now,
    )
    .first<PostRow>();
  if (!row) throw new Error("insert returned no row");
  return json(
    { ok: true, post: publicPost(row, env, new URL(request.url).origin) },
    201,
    cors,
  );
}

export async function updatePost(
  request: Request,
  env: Env,
  id: number,
  input: PostInput,
  cors: Record<string, string>,
): Promise<Response> {
  const old = await env.DB.prepare("SELECT * FROM posts WHERE id = ?")
    .bind(id)
    .first<PostRow>();
  if (!old) return json({ ok: false, error: "No such post." }, 404, cors);
  const html = renderMarkdown(input.body, env.SITE_URL, old.hard_breaks === 1);
  const row = await env.DB.prepare(
    `UPDATE posts SET
       title = ?, summary = ?, body = ?, body_html = ?, photos = ?,
       link_url = ?, link_title = ?, link_description = ?, link_image = ?,
       link_site = ?, updated_at = ?
     WHERE id = ?
     RETURNING *`,
  )
    .bind(
      input.title,
      input.summary,
      input.body,
      html,
      JSON.stringify(input.photos),
      input.link?.url ?? null,
      input.link?.title ?? null,
      input.link?.description ?? null,
      input.link?.image ?? null,
      input.link?.site ?? null,
      nepalNow(),
      id,
    )
    .first<PostRow>();
  const kept = new Set(input.photos.map((p) => p.name));
  await Promise.all(
    photosOf(old)
      .filter((p) => !kept.has(p.name))
      .map((p) => deletePhoto(env, p.name)),
  );
  return json(
    { ok: true, post: publicPost(row!, env, new URL(request.url).origin) },
    200,
    cors,
  );
}

export async function deletePost(
  env: Env,
  id: number,
  cors: Record<string, string>,
): Promise<Response> {
  const row = await env.DB.prepare("DELETE FROM posts WHERE id = ? RETURNING *")
    .bind(id)
    .first<PostRow>();
  if (!row) return json({ ok: false, error: "No such post." }, 404, cors);
  await Promise.all(photosOf(row).map((p) => deletePhoto(env, p.name)));
  return json({ ok: true }, 200, cors);
}

export async function uploadPhoto(
  request: Request,
  env: Env,
  cors: Record<string, string>,
): Promise<Response> {
  const declared = Number(request.headers.get("Content-Length") ?? 0);
  if (declared > MAX_PHOTO_BYTES) {
    return json({ ok: false, error: "The photo is over 2 MB." }, 413, cors);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > MAX_PHOTO_BYTES) {
    return json({ ok: false, error: "The photo is over 2 MB." }, 413, cors);
  }
  const type = sniffImage(bytes);
  if (!type) {
    return json(
      { ok: false, error: "Only JPEG, PNG and WebP photos." },
      415,
      cors,
    );
  }
  const params = new URL(request.url).searchParams;
  const width = Number(params.get("w"));
  const height = Number(params.get("h"));
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  ) {
    return json(
      { ok: false, error: "Send the photo's width and height." },
      400,
      cors,
    );
  }
  const name = newPhotoName(type);
  await savePhoto(env, name, bytes, type);
  return json(
    {
      ok: true,
      photo: {
        name,
        url: photoUrl(new URL(request.url).origin, name),
        width,
        height,
      },
    },
    201,
    cors,
  );
}

export async function linkPreview(
  raw: Record<string, unknown>,
  cors: Record<string, string>,
): Promise<Response> {
  if (!isWebUrl(raw.url)) {
    return json(
      { ok: false, error: "The link must start with http:// or https://." },
      400,
      cors,
    );
  }
  return json({ ok: true, link: await fetchLinkCard(raw.url) }, 200, cors);
}
