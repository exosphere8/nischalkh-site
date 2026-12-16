# nischalkh-api

A small Cloudflare Worker that saves service requests, feedback and the Posts
tab's posts into a Cloudflare D1 database (SQLite), and post photos into
Cloudflare R2. Free within the free allowances. Live at
https://api.khanal-nischal.com.np.

- `POST /api/inquiry` saves one request; `POST /api/feedback` one piece of
  feedback.
- `GET /api/posts` and `GET /api/posts/<slug>`: the posts, for everyone.
- `/api/admin/...`: writing, editing and deleting posts, for me only, after
  signing in with GitHub on https://khanal-nischal.com.np/unicorn-world/.
- `GET /api/health` answers `{"ok":true}` when the database works.

How and why the posts work this way: `../docs/posts-decision.md`.

The tables are in `migrations/`: `inquiries` for service requests and `feedback`
for feedback. The budget and deadline choices come from
`../data/request_form.json`, which the website's form also uses, so change them
there only.

## One-time setup (PowerShell, inside the api folder)

1. Install the tools: `npm install`
2. Sign in to Cloudflare: `npx wrangler login`
3. Create the database: `npx wrangler d1 create nischalkh-db` Copy the
   `database_id` it prints into `wrangler.toml`.
4. Create the table: `npm run db:migrate:remote`
5. Deploy: `npm run deploy` It prints the address, like
   `https://nischalkh-api.<your-name>.workers.dev`.
6. Open `<that address>/api/health` in a browser. You should see `{"ok":true}`.
7. Put the address in `../hugo.toml` as `apiURL`, then push. From now on "Ask
   about this" opens the form instead of an email.

## See the requests

```
$sql = "SELECT id, created_at, service, name, email, phone, budget,
  deadline, status FROM inquiries ORDER BY id DESC"
npx wrangler d1 execute nischalkh-db --remote --command $sql
```

Or open the Cloudflare dashboard, go to Storage and Databases, D1, nischalkh-db,
and use the Console tab.

Mark a request when you have answered it:

```
$sql = "UPDATE inquiries SET status = 'replied' WHERE id = 3"
npx wrangler d1 execute nischalkh-db --remote --command $sql
```

Status can be `new`, `replied`, `won`, `lost` or `spam`.

Read the feedback the same way:

```
$sql = "SELECT id, created_at, about, stars, name, email, message
  FROM feedback ORDER BY id DESC"
npx wrangler d1 execute nischalkh-db --remote --command $sql
```

Average stars and how many people left feedback:

```
$sql = "SELECT ROUND(AVG(stars), 1) AS average_stars, COUNT(stars) AS rated,
  COUNT(*) AS total FROM feedback"
npx wrangler d1 execute nischalkh-db --remote --command $sql
```

## Spam protection

A hidden field already stops simple bots. For stronger protection, turn on
Cloudflare Turnstile (free):

1. In the Cloudflare dashboard open Turnstile and add a widget for
   `khanal-nischal.com.np` (and `exosphere8.github.io` while you test).
2. Put the site key in `../hugo.toml` as `turnstileSiteKey`.
3. Save the secret key in the Worker: `npx wrangler secret put TURNSTILE_SECRET`

## Posts: one-time setup (PowerShell, inside the api folder)

Do these once, in this order. The domain khanal-nischal.com.np must already
show Active in Cloudflare.

1. Turn on R2: in the Cloudflare dashboard open R2 Object Storage and
   follow the steps (it may ask for a card or PayPal; nothing is charged
   below the free allowance). Then create the photo bucket:
   `npx wrangler r2 bucket create nischalkh-photos`
2. Create the posts tables: `npm run db:migrate:remote`
3. Make a GitHub OAuth app for the admin sign-in. On GitHub: Settings,
   Developer settings, OAuth Apps, New OAuth App.
   - Application name: `khanal-nischal.com.np admin`
   - Homepage URL: `https://khanal-nischal.com.np`
   - Authorization callback URL:
     `https://api.khanal-nischal.com.np/auth/github/callback`

   Register it, then click "Generate a new client secret". Save both in the
   Worker (each command asks you to paste the value):
   `npx wrangler secret put GITHUB_CLIENT_ID` and
   `npx wrangler secret put GITHUB_CLIENT_SECRET`
4. Make the token that rebuilds the site after a post. On GitHub: Settings,
   Developer settings, Personal access tokens, Fine-grained tokens, Generate
   new token. Repository access: only `exosphere8/nischalkh-site`.
   Permissions: Actions, Read and write, and nothing else. Save it with
   `npx wrangler secret put GITHUB_DEPLOY_TOKEN`. When it expires, make a new
   one the same way.
5. Deploy: `npm run deploy`. This also creates api.khanal-nischal.com.np.
6. Move the old Markdown posts in: run `node scripts/import-posts.mjs`,
   then:

   ```
   npx wrangler d1 execute nischalkh-db --remote `
     --file=scripts/import-posts.sql
   ```
7. Check: https://api.khanal-nischal.com.np/api/posts lists every post.

## Deploy from GitHub automatically

`.github/workflows/deploy-api.yml` tests every change and, on `main`, applies
migrations, deploys and checks `/api/health`. It needs:

- Repository secret `CLOUDFLARE_API_TOKEN`: create it in Cloudflare under My
  Profile, API Tokens, with the "Edit Cloudflare Workers" template plus D1 Edit
  permission.
- Repository secret `CLOUDFLARE_ACCOUNT_ID`: shown on the Workers and Pages
  overview page.
- Repository variable `API_URL`: `https://api.khanal-nischal.com.np`.

If a deploy from GitHub fails on the custom domain, give the token
"Zone, DNS, Edit" for khanal-nischal.com.np as well; if it fails on the
photo bucket, add "Account, Workers R2 Storage, Edit".

## Work on it locally

```
copy .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

The API runs at http://127.0.0.1:8787 with its own local database. Run `npm test`
for the tests and `npm run typecheck` for type errors.

To use the local API from the site, start Hugo with
`$env:HUGO_PARAMS_APIURL="http://localhost:8787"; hugo server`.

Use `localhost`, not `127.0.0.1`, on both sides: the admin cookie is only sent
when the site and the API share the same host name. Admin sign-in on your
laptop needs a second GitHub OAuth app whose callback URL is
`http://localhost:8787/auth/github/callback`; put its id and secret in
`.dev.vars`.
