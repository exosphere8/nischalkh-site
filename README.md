# khanal-nischal.com.np

[![Deploy site][site-badge]][site-runs] [![CI][ci-badge]][ci-runs]

My personal website: who I am, my work and projects, and a feed where I post
like on Facebook. It is a [Hugo](https://gohugo.io) site on GitHub Pages, with
a small Cloudflare Worker for the parts that need a server. It costs रु 0 to
run.

**Live:** https://khanal-nischal.com.np

## What's on it

- **Posts**: a Facebook-style feed with text, photos and link previews. I
  write, edit and delete posts on the site itself, at `/unicorn-world/`.
- **Who am I?, Experience, Education, Skills and Projects**: my profile, each
  section kept in a small YAML file.
- **My Vehicle**: fuel, distance and cost per km for my bike, worked out from
  my monthly notes.
- **Favorites**: the cartoons, TV series, songs, cars and bikes I love, with
  picture carousels.
- **Services**: what I offer, each with an "Ask about this" request form.
- **Feedback**, **Buy me a coffee** (eSewa and bank QR codes) and **Contact**.
- A few surprises: a "Wanna know me?" question for first-time visitors (say
  No and a unicorn war breaks out), a small unicorn that flies across the page
  now and then, and the NK monogram in the browser tab.

Without JavaScript, every section still shows, one after another.

## How it works

```mermaid
flowchart LR
  visitor([Visitor]) --> pages[GitHub Pages<br>khanal-nischal.com.np]
  visitor --> worker[Cloudflare Worker<br>api.khanal-nischal.com.np]
  worker --> d1[(D1 database<br>posts, requests, feedback)]
  worker --> r2[(R2 bucket<br>post photos)]
  me([Me, on /unicorn-world/]) -->|sign in with GitHub| worker
  worker -->|after each post| actions[GitHub Actions]
  actions -->|download posts, build with Hugo| pages
```

| Part    | Built with                                                   |
| ------- | ------------------------------------------------------------ |
| Site    | Hugo 0.140.2 (extended), one stylesheet, small scripts       |
| Hosting | GitHub Pages, built and published by GitHub Actions          |
| API     | Cloudflare Worker in TypeScript, with D1 (SQLite) and R2     |
| Sign-in | GitHub OAuth, for my account only                            |
| Domain  | khanal-nischal.com.np, with DNS on Cloudflare's free plan    |
| Fonts   | Dancing Script, Lora and Source Sans 3 (SIL OFL 1.1)         |

## Repository layout

```
api/          the Worker: forms, posts and sign-in (see api/README.md)
assets/css/   the stylesheet
content/      the posts (from the API) and the /unicorn-world/ page
data/         YAML for each profile section
docs/         decision records
layouts/      Hugo templates
static/       fonts, images, icons and the page scripts
testdata/     sample posts, so CI can build without the live API
.github/      workflows: CI, Deploy site and Deploy API
```

## Where things live

| To change...                 | Edit this file                    |
| ---------------------------- | --------------------------------- |
| Name, email, phone, links    | `hugo.toml` (the `[params]` part) |
| Job experience               | `data/experience.yaml`            |
| Education                    | `data/education.yaml`             |
| Skills                       | `data/skills.yaml`                |
| Projects                     | `data/projects.yaml`              |
| Services                     | `data/services.yaml`              |
| Favorites                    | `data/favorites.yaml`             |
| My Vehicle                   | `data/vehicle.yaml`               |
| Buy me a coffee              | `data/support.yaml`               |
| "Who am I?" and "Intro" text | `layouts/index.html`              |
| Colours and fonts            | `assets/css/main.css`             |
| Profile photo                | `static/img/profile.jpg` (square) |
| Budget and deadline choices  | `data/request_form.json`          |
| Form backend (database)      | `api/` (see `api/README.md`)      |
| Blog posts                   | the site's `/unicorn-world/` page |

## Write a post

1. Open https://khanal-nischal.com.np/unicorn-world/ and sign in with GitHub.
   Only my account gets in.
2. Write, add photos or paste a link (a preview card appears), and press
   Post. A title is optional: add one for a longer post.
3. The post shows in the feed straight away. Its own page is built by the
   Deploy site workflow a minute or two later.

Posts live in the API's database and photos in R2, not in this repository.
Edit or delete them on the same page. Why it works this way is in
`docs/posts-decision.md`.

## Preview on your laptop

Install Hugo once (PowerShell):

```
winget install Hugo.Hugo.Extended
```

Then, inside this folder, get the posts and start Hugo:

```
curl.exe -o data/posts.json "https://api.khanal-nischal.com.np/api/posts?all=1"
hugo server
```

Without internet, copy the sample instead: `copy testdata\posts.json data\`.

Open http://localhost:1313. The page reloads every time you save a file.

## Service requests and feedback

"Ask about this" on the Services tab opens a form, and the Feedback tab has
its own form. Both are saved in the D1 database by the Worker in `api/`.
Setup and how to read the requests are in `api/README.md`. If `apiURL` in
`hugo.toml` is empty, the button opens an email instead.

## How it is published

- **CI** runs on every pull request: it builds the site with the sample
  posts, tests the API and scans for secrets.
- **Deploy site** runs on every push to `main`, after every post (the Worker
  starts it) and after every API deploy. It downloads the posts, builds the
  site with Hugo and publishes it to GitHub Pages.
- **Deploy API** tests the API and deploys it to Cloudflare when `api/`
  changes on `main`.

Changes reach `main` through pull requests, squash merged once CI is green.

## Credits

Made by Nischal Khanal (Midnight Croissant). The fonts are Dancing Script,
Lora and Source Sans 3, under the SIL Open Font License 1.1 (their licences
are in `static/fonts/`).

[site-badge]: https://github.com/exosphere8/nischalkh-site/actions/workflows/deploy-site.yml/badge.svg
[site-runs]: https://github.com/exosphere8/nischalkh-site/actions/workflows/deploy-site.yml
[ci-badge]: https://github.com/exosphere8/nischalkh-site/actions/workflows/ci.yml/badge.svg
[ci-runs]: https://github.com/exosphere8/nischalkh-site/actions/workflows/ci.yml
