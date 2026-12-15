// After a post is saved, start the Deploy site workflow so the post gets its
// own page about a minute later. The token is a fine-grained GitHub token
// that may only run workflows in this one repository. Without it, posts
// still show in the feed straight away; their pages wait for the next
// deploy.

import type { Env } from "./http";

export async function requestRebuild(env: Env): Promise<boolean> {
  if (!env.GITHUB_DEPLOY_TOKEN) return false;
  const res = await fetch(
    `https://api.github.com/repos/${env.SITE_REPO}/actions/workflows/` +
      "deploy-site.yml/dispatches",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_DEPLOY_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "nischalkh-api",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ref: "main" }),
    },
  );
  if (res.status !== 204) {
    console.error("rebuild request failed", res.status, await res.text());
    return false;
  }
  return true;
}
