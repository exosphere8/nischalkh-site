-- Posts for the Posts tab, written from the admin page, and the sign-in
-- sessions of the one admin who may write them (docs/posts-decision.md).

CREATE TABLE posts (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  -- The post's address: /posts/<slug>/. Never changes after it is made.
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT,
  summary          TEXT,
  -- What I wrote, in Markdown, and the HTML made from it. NULL HTML means
  -- "render me again", which is how moved-over posts get theirs.
  body             TEXT NOT NULL,
  body_html        TEXT,
  -- 1: every Enter is a new line (written here, like Facebook).
  -- 0: plain Markdown (moved over from files wrapped at 80 columns).
  hard_breaks      INTEGER NOT NULL DEFAULT 1 CHECK (hard_breaks IN (0, 1)),
  -- JSON list of {name, alt, width, height}; the files are in PHOTOS.
  photos           TEXT NOT NULL DEFAULT '[]',
  link_url         TEXT,
  link_title       TEXT,
  link_description TEXT,
  link_image       TEXT,
  link_site        TEXT,
  -- Nepal time, e.g. 2026-12-15T20:00:00+05:45, so they sort as text.
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL
);

CREATE INDEX idx_posts_created_at ON posts (created_at);

CREATE TABLE admin_sessions (
  -- SHA-256 of the cookie value; the value itself is never stored.
  token_hash  TEXT PRIMARY KEY,
  github_id   INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at  TEXT NOT NULL
);
