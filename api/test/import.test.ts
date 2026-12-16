// Migration 0005 moved the old Markdown posts into the posts table. These
// tests check it ran the way docs/posts-decision.md says: every post keeps
// its address and date, and the Favorites shortcodes became plain links.

import { describe, expect, it } from "vitest";
import worker, { type Env } from "../src/index";
import { makeD1, makeR2 } from "./support/d1";

const SITE = "https://khanal-nischal.com.np";

function env(): Env {
  return {
    DB: makeD1() as any,
    PHOTOS: makeR2() as any,
    ALLOWED_ORIGINS: SITE,
    SITE_URL: SITE,
    SITE_REPO: "exosphere8/nischalkh-site",
    ADMIN_GITHUB_ID: "101312106",
  };
}

describe("the moved-over Markdown posts", () => {
  it("are all there, newest first, at their old addresses", async () => {
    const res = await worker.fetch(
      new Request("https://api.khanal-nischal.com.np/api/posts?all=1"),
      env(),
    );
    const { posts } = (await res.json()) as any;
    expect(posts.map((p: any) => p.slug)).toEqual([
      "how-khanalchess-ships",
      "khanalchess-on-aws",
      "khanalchess-is-live",
      "breaking-bad",
      "the-boys",
      "peaky-blinders",
      "dream-cars",
      "dream-bikes",
      "cartoons",
      "songs",
      "how-this-site-is-built",
    ]);
    expect(posts[0].url).toBe(`${SITE}/posts/how-khanalchess-ships/`);
    expect(posts[3].createdAt).toBe("2026-12-09T00:40:00+05:45");
    for (const post of posts) {
      expect(post.title).toBeTruthy();
      expect(post.summary).toBeTruthy();
      expect(post.photos).toEqual([]);
      expect(post.bodyHtml).not.toContain("{{");
    }
  });

  it("turn Favorites shortcodes into links to the cards", async () => {
    const res = await worker.fetch(
      new Request("https://api.khanal-nischal.com.np/api/posts/the-boys"),
      env(),
    );
    const { post } = (await res.json()) as any;
    expect(post.bodyHtml).toContain('<a href="/#fav-the-boys">');
  });

  it("keep plain Markdown paragraphs, not a line break per Enter", async () => {
    const db = makeD1();
    const rows = db.raw
      .prepare("SELECT DISTINCT hard_breaks FROM posts")
      .all() as { hard_breaks: number }[];
    expect(rows).toEqual([{ hard_breaks: 0 }]);
  });
});
