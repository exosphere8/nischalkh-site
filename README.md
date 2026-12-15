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

## Write a blog post

1. Make a new file in `content/posts/`, for example
   `content/posts/my-first-deploy.md`.
2. Start it with this header, then write the post in Markdown below it:

   ```
   ---
   title: "My first deploy"
   date: 2026-12-10
   summary: "One or two sentences shown on the post card."
   ---
   ```

3. Commit and push to `main`. The site updates in about a minute.

Add `draft: true` to the header to keep a post hidden while you work on it.

## Preview on your laptop

Install Hugo once (PowerShell):

```
winget install Hugo.Hugo.Extended
```

Then, inside this folder:

```
hugo server
```

Open http://localhost:1313. The page reloads every time you save a file.

## Service requests and feedback

"Ask about this" on the Services tab opens a form, and the Feedback tab has its
own form. Both are saved in a Cloudflare D1 database by the Worker in `api/`.
Setup and how to read the requests are in `api/README.md`. Until `apiURL` is set
in `hugo.toml`, the button opens an email instead.

## How it is published

- `.github/workflows/deploy-site.yml` runs on every push to `main`: it installs
  Hugo, builds the site into `public/` and publishes it to GitHub Pages.
- `.github/workflows/deploy-api.yml` tests the API on every pull request and
  deploys it to Cloudflare when `api/` changes on `main`.

The domain khanal-nischal.com.np points to GitHub Pages through Cloudflare
DNS.
