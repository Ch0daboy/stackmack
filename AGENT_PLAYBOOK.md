# Agent Playbook (Headless Flow)

This is the **deterministic checklist** an AI coding agent follows to get a new project online with the least user friction.

## 0) Collect inputs (ask once)
Ask the user (or read from env/flags):
- **Project name** (kebab-case is best): e.g., `myapp`
- **Components** to include:
  - Web UI (Pages + Vite/React) [y/N]
  - Database **D1** [Y/n]
  - Key-Value **KV** [y/N]
  - Object storage **R2** [y/N]
  - **Queues** (background jobs) [y/N]
  - **Cron** schedule (e.g., `*/5 * * * *`) or leave blank
- **Auth**: none | later (Lucia is pre-wired as a stub)
- **Create resources automatically?** [Y/n]
- **Cloudflare API token** (preferred for headless) or run `wrangler login`

## 1) Environment readiness
- Ensure **Node 18+** and **wrangler** available. If not, install with `npm i -g wrangler`.
- If using token: set `CLOUDFLARE_API_TOKEN` for this process only (do not write to repo).
- Verify account context with: `wrangler whoami`.

## 2) Template wiring
- Replace placeholders in `api/wrangler.toml` & `api/package.json` based on inputs.
- If selected, **uncomment** resource blocks (KV, R2, Queues, Cron).
- Write `project.config.json` with choices to enable idempotent runs.

## 3) Resource provisioning (optional)
- **D1**: `wrangler d1 create <name>` ⇒ capture `database_id` and set in `wrangler.toml`.
- **KV**: `wrangler kv namespace create <name>` ⇒ capture `id` and set in `wrangler.toml`.
- **R2**: `wrangler r2 bucket create <bucket>`.
- **Queues**: `wrangler queues create <queue>`.
- **Cron**: update `triggers.crons` in `wrangler.toml`.

## 4) Install & initialize
- In `/api`: `npm i`, then `npm run migrate:generate` and `npm run migrate:apply` (if D1).
- In `/web` (if created): `npm i` and `npm run build`.
- Create a Pages project and deploy from CLI:
  - `npx wrangler pages project create <name> --production-branch=main || true`
  - `npx wrangler pages deploy web/dist --project-name=<name>`

## 5) Deploy API
- `cd api && npm run deploy`

## 6) Output success summary
- Print the Worker URL (`*.workers.dev`), any resource names, and the next steps.
