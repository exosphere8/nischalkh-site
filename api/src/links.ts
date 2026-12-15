// Reads a linked page's title, description and picture for its preview
// card, the way Facebook does. Best effort: if the page is slow, blocks
// bots or has no tags, the card falls back to the site's name.

export interface LinkCard {
  url: string;
  title: string;
  description: string | null;
  image: string | null;
  site: string;
}

const MAX_HTML_BYTES = 300_000;

export function isWebUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
}

function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>
      String.fromCodePoint(parseInt(n, 16)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function metaContent(html: string, names: string[]): string | null {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const key = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
    if (!key || !names.includes(key.toLowerCase())) continue;
    const content = /content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i.exec(
      tag,
    );
    const value = content?.[1] ?? content?.[2];
    if (value?.trim()) return decodeEntities(value);
  }
  return null;
}

function clip(text: string | null, max: number): string | null {
  if (!text) return null;
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export function cardFromHtml(html: string, pageUrl: string): LinkCard {
  const url = new URL(pageUrl);
  const siteName = url.hostname.replace(/^www\./, "");
  const title =
    metaContent(html, ["og:title", "twitter:title"]) ??
    decodeEntities(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? "");
  let image = metaContent(html, ["og:image", "twitter:image"]);
  if (image) {
    try {
      image = new URL(image, url).href;
      if (!image.startsWith("https://")) image = null;
    } catch {
      image = null;
    }
  }
  return {
    url: url.href,
    title: clip(title, 200) || siteName,
    description: clip(
      metaContent(html, [
        "og:description",
        "twitter:description",
        "description",
      ]),
      300,
    ),
    image,
    site: clip(metaContent(html, ["og:site_name"]), 80) ?? siteName,
  };
}

export async function fetchLinkCard(pageUrl: string): Promise<LinkCard> {
  const fallback = cardFromHtml("", pageUrl);
  try {
    const res = await fetch(pageUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(5000),
      headers: {
        "User-Agent": "khanal-nischal.com.np link preview",
        Accept: "text/html",
      },
    });
    if (!res.ok || !(res.headers.get("Content-Type") ?? "").includes("html")) {
      return fallback;
    }
    const reader = res.body?.getReader();
    if (!reader) return fallback;
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (size < MAX_HTML_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      size += value.length;
    }
    await reader.cancel().catch(() => undefined);
    const html = new TextDecoder().decode(
      chunks.reduce((all, c) => {
        const next = new Uint8Array(all.length + c.length);
        next.set(all);
        next.set(c, all.length);
        return next;
      }, new Uint8Array()),
    );
    return cardFromHtml(html, res.url || pageUrl);
  } catch {
    return fallback;
  }
}
