// Where post photos are kept. Workers KV for now (no card needed on the
// Cloudflare account); everything that touches storage is in this file,
// so moving to R2 later changes only this file and wrangler.toml.

import type { Env } from "./http";
import { randomHex } from "./http";

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export type PhotoType = keyof typeof TYPES;

// A photo's public name, as it appears in /api/photos/<name>.
export const PHOTO_NAME = /^[a-z0-9]{8,40}\.(jpg|png|webp)$/;

// Trust the file's first bytes, not the name or the header it came with.
export function sniffImage(bytes: Uint8Array): PhotoType | null {
  const b = bytes;
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
    return "image/jpeg";
  }
  if (
    b.length >= 8 &&
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47
  ) {
    return "image/png";
  }
  const ascii = (start: number, end: number) =>
    String.fromCharCode(...b.slice(start, end));
  if (b.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") {
    return "image/webp";
  }
  return null;
}

export function newPhotoName(type: PhotoType): string {
  return `${Date.now().toString(36)}${randomHex(8)}.${TYPES[type]}`;
}

export async function savePhoto(
  env: Env,
  name: string,
  bytes: Uint8Array,
  type: PhotoType,
): Promise<void> {
  await env.PHOTOS.put(`photo:${name}`, bytes, {
    metadata: { type },
  });
}

export async function loadPhoto(
  env: Env,
  name: string,
): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  const { value, metadata } = await env.PHOTOS.getWithMetadata<{
    type: string;
  }>(`photo:${name}`, "arrayBuffer");
  if (!value) return null;
  return { bytes: value, type: metadata?.type ?? "application/octet-stream" };
}

export async function deletePhoto(env: Env, name: string): Promise<void> {
  await env.PHOTOS.delete(`photo:${name}`);
}

export function photoUrl(apiOrigin: string, name: string): string {
  return `${apiOrigin}/api/photos/${name}`;
}
