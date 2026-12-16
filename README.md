# khanal-nischal.com.np

My personal website: profile, job experience, skills, projects, services and
blog. Built with [Hugo](https://gohugo.io) and published to GitHub Pages by
GitHub Actions. Costs रु 0 to run.

## Where things live

| To change...                 | Edit this file                    |
| ---------------------------- | --------------------------------- |
| Name, email, phone, links    | `hugo.toml` (the `[params]` part) |
| Job experience               | `data/experience.yaml`            |
| Education                    | `data/education.yaml`             |
| Skills                       | `data/skills.yaml`                |
| Projects                     | `data/projects.yaml`              |
| Services                     | `data/services.yaml`              |
| "Who am I?" and "Intro" text | `layouts/index.html`              |
| Colours and fonts            | `assets/css/main.css`             |
| Profile photo                | put a square photo at             |
|                              | `static/img/profile.jpg`          |
| Budget and deadline choices  | `data/request_form.json`          |
| Form backend (database)      | `api/` (see `api/README.md`)      |
| Blog posts                   | the site's `/unicorn-world/` page |

## Write a post

Posts are written on the site itself, like Facebook
(`docs/posts-decision.md`):

1. Open https://khanal-nischal.com.np/unicorn-world/ and sign in with
   GitHub. Only my account gets in.
2. Write, add photos or paste a link (a preview card appears), and press
   Post. A title is optional: add one for a longer post.
3. The post shows in the feed straight away. Its own page is built by the
   Deploy site workflow a minute or two later.

The posts are kept in the API's database and the photos in R2, not in this
repository. Edit or delete them on the same page.

## Preview on your laptop

Install Hugo once (PowerShell):

```
winget install Hugo.Hugo.Extended
```

Then, inside this folder, get the posts (they live in the API, not in this
repository) and start Hugo:

```
curl.exe -o data/posts.json "https://api.khanal-nischal.com.np/api/posts?all=1"
hugo server
```

Without internet, copy the sample instead: `copy testdata\posts.json data\`.

Open http://localhost:1313. The page reloads every time you save a file.

## Service requests and feedback

"Ask about this" on the Services tab opens a form, and the Feedback tab has its
own form. Both are saved in a Cloudflare D1 database by the Worker in `api/`.
Setup and how to read the requests are in `api/README.md`. Until `apiURL` is set
in `hugo.toml`, the button opens an email instead.

## How it is published

- `.github/workflows/deploy-site.yml` runs on every push to `main`, after
  every post (the Worker starts it) and after every API deploy: it downloads
  the posts from the API, builds the site with Hugo into `public/` and
  publishes it to GitHub Pages.
- `.github/workflows/deploy-api.yml` tests the API on every pull request and
  deploys it to Cloudflare when `api/` changes on `main`.

The domain khanal-nischal.com.np points to GitHub Pages through Cloudflare
DNS, and api.khanal-nischal.com.np is the Worker.
