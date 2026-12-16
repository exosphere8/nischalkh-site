# Posts written from the website, like Facebook

Status: accepted (15 December 2026)

## Context

Every post on the Posts tab is a Markdown file in `content/posts/`. Writing
one means a branch, a commit and a pull request, which is fine for code but
slow for a quick update with a photo. I want to post the way Facebook works:
open a page, write, add photos or a link, press Post, and see it on the site.

Only the Posts tab works this way for now. Favorites, My Vehicle, Projects
and the other tabs stay as files in the repository.

Visitors can only read posts. No likes or comments yet.

## Decision

1. **Posts live in the D1 database** that already holds the forms, in a new
   `posts` table. The existing Markdown posts move into it once, and keep
   their addresses (`/posts/breaking-bad/` stays `/posts/breaking-bad/`).
   They moved in as migration `0005_import_markdown_posts.sql`, so a
   migration's run-once rule also means a post deleted later never comes
   back.
2. **The Worker serves them**: `GET /api/posts` and `GET /api/posts/{slug}`
   for everyone, and `/api/admin/...` to write, edit and delete.
3. **Only I can write.** The admin page is `/unicorn-world`. It signs in
   with GitHub, and the Worker lets in exactly one GitHub account, matched
   by its user id (101312106, exosphere8), which never changes even if the
   username does. After sign-in the Worker keeps a session in D1 (only a
   SHA-256 hash of the cookie value) and sets a cookie named `nk_admin`:
   Secure, HttpOnly, SameSite=Lax, 7 days. GitHub's own access token is used
   once to read who signed in, then thrown away.
4. **Photos** are shrunk in the browser (at most 1600 pixels, WebP or JPEG)
   before upload, which also strips the camera's location data. They are
   stored in the Cloudflare R2 bucket `nischalkh-photos`, which is made for
   files and is free up to 10 GB a month. R2 needs a card or PayPal on the
   Cloudflare account; I am charged only above the free allowance. All
   storage calls sit in `api/src/photos.ts`.
5. **Links** in a post get a preview card. The Worker reads the linked
   page's title, description and image when the post is saved.
6. **Posting feels instant, and the pages stay real.** A new post shows in
   the feed straight away, because the Posts tab asks the API for the latest
   posts when it opens. In the background, saving a post starts the Deploy
   site workflow, which downloads every post from the API and builds a real
   page for each one. About a minute later the post has its own address that
   search engines can read and that shows a preview card when shared.
7. **The API moves to api.khanal-nischal.com.np.** The sign-in cookie must
   be first-party: on `*.workers.dev` it would be a third-party cookie, which
   many browsers block.

## Why not the alternatives

- **Cloudflare Access with an email code** (the first plan): its onboarding
  asks for card or PayPal details even on the free plan.
- **Posts as files that the Worker commits to the repository**: `main` is
  protected and accepts only pull requests, so every post would need one.
- **Loading posts only in the browser**: instant, but search engines and
  share previews would see an empty page.
- **Workers KV for photos**: needs no card, but it is made for small
  values, not files, and allows only 1,000 writes a day on the free plan.

## Security

- Writes need the session cookie, an allowed `Origin` header, and JSON or
  an image content type, so another website cannot post as me.
- Markdown is turned into HTML on the server. Raw HTML in a post is shown
  as text, and links may only use http, https or mailto.
- Uploads must really be JPEG, PNG or WebP (checked by their first bytes)
  and at most 2 MB.
- The rebuild uses a fine-grained GitHub token that can only start
  workflows in this one repository.

## Consequences

- The site build needs the API: the deploy downloads the posts first, and
  if the API is down the build stops and the live site stays as it was.
- Pull request checks build the site without posts, which is enough to
  prove the templates work.
- One-time setup: R2 turned on, the `nischalkh-photos` bucket, a GitHub
  OAuth app, three secrets on the Worker, and the api subdomain (steps in
  `api/README.md`).
