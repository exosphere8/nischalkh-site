---
title: "KhanalChess moved to AWS"
date: 2026-12-15T20:05:00+05:45
description: >-
  How I moved KhanalChess from Render to AWS in Sydney with Terraform: VPC,
  RDS, one ARM server, no SSH, and secrets in SSM.
summary: >-
  The free Render database was about to expire, so I moved the whole app to
  AWS in Sydney, built with Terraform.
---

The free Render database was due to expire at the end of December, so I moved
KhanalChess to AWS in Sydney, built with Terraform. The API and the database
moved on 10 December 2026, and the frontend followed on 13 December. Nothing
runs on Render any more.

What it runs on:

- A VPC with one public and two private subnets, and no NAT gateway.
- RDS PostgreSQL 17, encrypted and not public. Only the API's security group
  can reach its port.
- One EC2 t4g.micro (ARM) for the API, with no SSH key and no port 22. Shell
  access goes through SSM Session Manager.
- Secrets in SSM Parameter Store. The server can read exactly three of them,
  and the database password never enters the Terraform state.
- Caddy in front, with free Let's Encrypt certificates for khanalchess.com and
  api.khanalchess.com.

It costs about $34 a month (the server $13.31, the database $21.01), paid from
AWS credits for now.
