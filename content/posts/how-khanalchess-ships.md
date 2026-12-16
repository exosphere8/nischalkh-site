---
title: "How KhanalChess ships a change"
date: 2026-12-15T20:10:00+05:45
description: >-
  Six checks on every pull request, deploys to AWS through GitHub OIDC with no
  stored keys, smoke tests, and a rollback workflow called Banana.
summary: >-
  Every change goes through six checks, deploys itself to AWS without stored
  keys, and can be rolled back with a workflow called Banana.
---

Every change to KhanalChess is a small pull request, and nothing reaches main
until six checks pass: the tests against a real PostgreSQL, the linter, the
Docker build on x86 and on ARM, the frontend checks, and a scan for committed
secrets.

After a squash merge:

1. The API and frontend images are built for amd64 and arm64 and published to
   GHCR.
2. GitHub Actions signs in to AWS through OIDC, with a one-hour role and no
   stored keys.
3. It deploys that exact commit through SSM, waits until /version reports
   it, then smoke tests /health and /health/db.

If something goes wrong, a workflow called Banana rolls back to an earlier
commit the same way. UptimeRobot checks /health/db every five minutes and
emails me when it fails.

I also proved the gates work by breaking them on purpose. Pull requests #13,
#16 and #26 broke a test, the linter and the smoke test, were never merged,
and stay closed as evidence.
