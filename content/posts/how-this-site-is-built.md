---
title: "How this site is built, for free"
date: 2026-12-08
description: "A free .com.np domain, Cloudflare DNS, Hugo and GitHub Pages."
summary: >-
  My whole website costs nothing to run. Here is the stack: a free .com.np
  domain, Cloudflare for DNS, Hugo to build the pages and GitHub Actions to
  publish them on GitHub Pages.
---

This website costs **रु 0 a year** to run. Here is how it fits together.

## The domain

Nepali citizens can get a `.com.np` domain **for free** from Mercantile at
register.com.np. You send a scan of your citizenship and a short cover letter,
and the domain usually gets approved within a few days.

Two lessons from my own application. The name has to match your citizenship:
nischalkh.com.np was turned down, so this site lives at khanal-nischal.com.np.
And keep file names plain, like `CoverLetter.jpg`: a name with spaces, dots
or dashes gets the request rejected.

## DNS with Cloudflare

**Cloudflare's free plan** runs the DNS. It answers the question "where does
khanal-nischal.com.np live?" and also gives the site **free HTTPS**.

## Hugo

**Hugo** turns simple files into a full website. My job history, skills and
projects live in small YAML files, and each blog post is a Markdown file like
this one. Hugo puts them into the page layout.

## GitHub Actions and GitHub Pages

Every time I push to the `main` branch, a **GitHub Actions** workflow builds the
site with Hugo and publishes it to GitHub Pages. No server to look after, nothing
to pay.

That is the whole pipeline: **write, push, and the site updates itself**.
