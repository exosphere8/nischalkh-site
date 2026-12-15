// Turns a post's Markdown into HTML that is safe to put on the page.
// Raw HTML in a post is shown as text, links may only use http, https,
// mailto, a site path or a #fragment, and pictures must be https.

import { Marked, type Tokens } from "marked";
import { escapeHtml } from "./http";

const SAFE_LINK = /^(https?:\/\/|mailto:|\/|#)/i;

function makeRenderer(siteUrl: string, hardBreaks: boolean): Marked {
  const site = siteUrl.replace(/\/$/, "");
  return new Marked({
    gfm: true,
    breaks: hardBreaks,
    renderer: {
      html(token: Tokens.HTML | Tokens.Tag): string {
        return escapeHtml(token.text);
      },
      link(token: Tokens.Link): string {
        const text = this.parser.parseInline(token.tokens);
        const href = token.href.trim();
        if (!SAFE_LINK.test(href)) return text;
        const external = /^https?:\/\//i.test(href) && !href.startsWith(site);
        const attrs = external
          ? ' target="_blank" rel="noopener noreferrer nofollow"'
          : "";
        const title = token.title ? ` title="${escapeHtml(token.title)}"` : "";
        return `<a href="${escapeHtml(href)}"${title}${attrs}>${text}</a>`;
      },
      image(token: Tokens.Image): string {
        if (!/^https:\/\//i.test(token.href)) return escapeHtml(token.text);
        return (
          `<img src="${escapeHtml(token.href)}"` +
          ` alt="${escapeHtml(token.text)}" loading="lazy">`
        );
      },
    },
  });
}

// hardBreaks: new posts treat every Enter as a new line, like Facebook.
// Posts moved over from Markdown files were wrapped at 80 columns, so for
// them a single line break is just a space.
export function renderMarkdown(
  markdown: string,
  siteUrl: string,
  hardBreaks: boolean,
): string {
  const html = makeRenderer(siteUrl, hardBreaks).parse(markdown, {
    async: false,
  });
  return html.trim();
}

// Plain text from rendered HTML, for summaries and share previews.
export function plainText(html: string, max = 200): string {
  const text = html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd() + "…";
}
