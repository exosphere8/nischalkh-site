# nischalkh-api

A small Cloudflare Worker that saves service requests from the website into a
Cloudflare D1 database (SQLite). Free on the Workers Free plan.

- `POST /api/inquiry` saves one request.
- `GET /api/health` answers `{"ok":true}` when the database works.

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

## Deploy from GitHub automatically

`.github/workflows/deploy-api.yml` tests every change and, on `main`, applies
migrations, deploys and checks `/api/health`. It needs:

- Repository secret `CLOUDFLARE_API_TOKEN`: create it in Cloudflare under My
  Profile, API Tokens, with the "Edit Cloudflare Workers" template plus D1 Edit
  permission.
- Repository secret `CLOUDFLARE_ACCOUNT_ID`: shown on the Workers and Pages
  overview page.
- Repository variable `API_URL`: the workers.dev address from step 5.

## Work on it locally

```
copy .dev.vars.example .dev.vars
npm run db:migrate:local
npm run dev
```

The API runs at http://127.0.0.1:8787 with its own local database. Run `npm test`
for the tests and `npm run typecheck` for type errors.

To use the local API from the site, start Hugo with
`$env:HUGO_PARAMS_APIURL="http://127.0.0.1:8787"; hugo server`.
