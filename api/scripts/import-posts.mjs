// Moves the Markdown posts in content/posts/ into the posts table, once
// (docs/posts-decision.md). Each post keeps its address: breaking-bad.md
// becomes /posts/breaking-bad/. Running it again skips posts already there.
//
//   node scripts/import-posts.mjs
//   npx wrangler d1 execute nischalkh-db --remote \
//     --file=scripts/import-posts.sql
//
// It writes the SQL to a file itself (not with >), because Windows
// PowerShell would save it as UTF-16, which wrangler cannot read.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const POSTS = join(import.meta.dirname, "..", "..", "content", "posts");
const OUT = join(import.meta.dirname, "import-posts.sql");

// Just enough YAML for our front matter: key: value, key: "value", and
// folded key: >- blocks.
function frontMatter(source) {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(source);
  if (!match) throw new Error("no front matter");
  const data = {};
  const lines = match[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = /^(\w+):\s*(.*)$/.exec(lines[i]);
    if (!m) continue;
    let value = m[2].trim();
    if (value === ">-" || value === ">") {
      const folded = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) {
        folded.push(lines[++i].trim());
      }
      value = folded.join(" ");
    } else if (/^".*"$/.test(value)) {
      value = JSON.parse(value);
    }
    data[m[1]] = value;
  }
  return { data, body: match[2].replace(/\r\n/g, "\n").trim() };
}

// {{< fav "breaking-bad" >}}my card{{< /fav >}}
//   becomes [my card](/#fav-breaking-bad)
function favLinks(body) {
  return body.replace(
    /\{\{<\s*fav\s+"([a-z0-9-]+)"\s*>\}\}([\s\S]*?)\{\{<\s*\/fav\s*>\}\}/g,
    (_, id, text) => `[${text.replace(/\s+/g, " ").trim()}](/#fav-${id})`,
  );
}

// Every time in the posts table is Nepal time, like 2026-12-09T00:40:00+05:45.
function nepalTime(value) {
  const plain = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(plain)) return `${plain}T00:00:00+05:45`;
  const date = new Date(plain);
  if (Number.isNaN(date.getTime())) throw new Error(`bad date ${plain}`);
  const shifted = new Date(date.getTime() + 345 * 60_000);
  return shifted.toISOString().slice(0, 19) + "+05:45";
}

const sql = (v) =>
  v === null || v === undefined ? "NULL" : `'${String(v).replace(/'/g, "''")}'`;

const statements = [];
for (const file of readdirSync(POSTS).sort()) {
  if (!file.endsWith(".md") || file.startsWith("_")) continue;
  const slug = basename(file, ".md");
  const { data, body } = frontMatter(readFileSync(join(POSTS, file), "utf8"));
  if (/\{\{</.test(favLinks(body))) {
    throw new Error(`${file} still has a shortcode the import cannot convert`);
  }
  const at = nepalTime(data.date);
  statements.push(
    "INSERT INTO posts (slug, title, summary, body, body_html, hard_breaks," +
      " photos, created_at, updated_at) VALUES (" +
      [
        sql(slug),
        sql(data.title || null),
        sql(data.summary || data.description || null),
        sql(favLinks(body)),
        "NULL",
        "0",
        "'[]'",
        sql(at),
        sql(at),
      ].join(", ") +
      ") ON CONFLICT (slug) DO NOTHING;",
  );
  console.log(`${at}  /posts/${slug}/  ${data.title ?? ""}`);
}

writeFileSync(OUT, statements.join("\n") + "\n", "utf8");
console.log(`\n${statements.length} posts written to ${OUT}`);
