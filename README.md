# Agent-Managed Cloudflare Stack (Template + Bootstrap CLI)

This repo is a **CLI-first template** for AI coding agents to spin up a full-stack app on **Cloudflare** with minimal human involvement.

**What you get**
- A bootstrap CLI (`bootstrap/bootstrap.mjs`) that:
  - Prompts for project details (name, web/API, DB, KV, R2, Queues, Cron).
  - Accepts a **Cloudflare API token** or runs `wrangler login`.
  - (Optionally) **provisions Cloudflare resources** via `wrangler`.
  - Replaces placeholders in config files and scaffolds a DX-friendly layout.
  - Installs dependencies and prints next steps (deploy, migrate, etc.).
- Minimal **Workers (Hono)** API and optional **Vite + React** web app.
- **D1 + Drizzle** schema and migration wiring (optional KV, R2, Queues, Cron).

> Requirements: Node 18+, `npm`, and `wrangler` (`npm i -g wrangler` or use `npx wrangler`).

## Quick start
```bash
# 1) Unzip and cd into the folder
cd agent-cli-template

# 2) Run the bootstrap (generates/patches files and can provision infra)
node bootstrap/bootstrap.mjs

# 3) Dev or deploy
cd api && npm run dev   # local/dev
# or
cd api && npm run deploy
```
See `AGENT_PLAYBOOK.md` for the step-by-step flow an agent should follow.
