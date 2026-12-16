import { describe, expect, it } from "vitest";
import { cardFromHtml } from "../src/links";
import { plainText, renderMarkdown } from "../src/markdown";
import { sniffImage } from "../src/photos";
import { slugify } from "../src/posts";

const SITE = "https://khanal-nischal.com.np";

describe("renderMarkdown", () => {
  it("turns every Enter into a line break for new posts", () => {
    expect(renderMarkdown("a\nb", SITE, true)).toBe("<p>a<br>b</p>");
  });

  it("keeps plain Markdown paragraphs for moved-over posts", () => {
    expect(renderMarkdown("a\nb", SITE, false)).toBe("<p>a\nb</p>");
  });

  it("opens outside links in a new tab, but not links to my own site", () => {
    const html = renderMarkdown(
      `[out](https://khanalchess.com) [home](${SITE}/#fav-cars) [tab](/#posts)`,
      SITE,
      false,
    );
    expect(html).toContain(
      '<a href="https://khanalchess.com" target="_blank"' +
        ' rel="noopener noreferrer nofollow">out</a>',
    );
    expect(html).toContain(`<a href="${SITE}/#fav-cars">home</a>`);
    expect(html).toContain('<a href="/#posts">tab</a>');
  });

  it("allows only https pictures", () => {
    expect(renderMarkdown("![a](http://x/y.png)", SITE, false)).not.toContain(
      "<img",
    );
    expect(renderMarkdown("![a](https://x/y.png)", SITE, false)).toContain(
      '<img src="https://x/y.png" alt="a" loading="lazy">',
    );
  });

  it("escapes attribute tricks in links", () => {
    const html = renderMarkdown(
      '[x](https://a.example/"onmouseover="alert(1))',
      SITE,
      false,
    );
    expect(html).not.toContain('"onmouseover="');
  });
});

describe("plainText", () => {
  it("strips tags and cuts at a word", () => {
    expect(plainText("<p>Hello <b>big</b> world of chess</p>", 14)).toBe(
      "Hello big…",
    );
  });
});

describe("cardFromHtml", () => {
  it("reads Open Graph tags", () => {
    const card = cardFromHtml(
      `<head><meta property="og:title" content="KhanalChess &amp; friends">
       <meta property="og:description" content="Play chess">
       <meta property="og:image" content="/kc.png">
       <meta property="og:site_name" content="KhanalChess"></head>`,
      "https://khanalchess.com/",
    );
    expect(card).toEqual({
      url: "https://khanalchess.com/",
      title: "KhanalChess & friends",
      description: "Play chess",
      image: "https://khanalchess.com/kc.png",
      site: "KhanalChess",
    });
  });

  it("falls back to the page title and the site name", () => {
    const card = cardFromHtml(
      "<title>Hello</title>",
      "https://www.example.com/a",
    );
    expect(card.title).toBe("Hello");
    expect(card.site).toBe("example.com");
    expect(card.image).toBeNull();
  });
});

describe("sniffImage", () => {
  it("knows JPEG, PNG and WebP by their first bytes", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(
      "image/jpeg",
    );
    expect(
      sniffImage(
        new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
    ).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("<svg>"))).toBeNull();
  });
});

describe("slugify", () => {
  it("makes short, plain addresses", () => {
    expect(slugify("Café déjà vu!")).toBe("cafe-deja-vu");
    expect(slugify("  KhanalChess is live  ")).toBe("khanalchess-is-live");
  });

  it("stops a long address at the last whole word in 60 letters", () => {
    expect(
      slugify(
        "Played a rapid game on KhanalChess tonight and won with a knight fork",
      ),
    ).toBe("played-a-rapid-game-on-khanalchess-tonight-and-won-with-a");
    expect(slugify("x".repeat(60) + " yy")).toBe("x".repeat(60));
    expect(slugify("a".repeat(70))).toBe("a".repeat(60));
  });
});
