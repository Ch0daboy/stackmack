# Project Rules

## Initial Setup

-Use `node bootstrap/bootstrap.mjs` to bootstrap the project according to the users prompt, fill in the blanks, use your best judgement.
-Prefer one-vendor, one-CLI (Cloudflare + wrangler). Avoid dashboards.
-Default choices: Workers + Hono, D1 + Drizzle, optional KV/R2/Queues, optional Cron.
-No third-party auth or payments in MVP unless explicitly requested.

### After bootstrapping is finished

Codex will be your main coding assistant, he will be doing most of the heavy lifting and grunt work. Your job, as the Lead Engineer on the project, is to review his work for errors and make adjustments if needed and to keep codex on task while you keep the bigger ppicture in mind and make sure we all work done adheres to the vision of the project as a whole. With those two distinct roles in mind and bootstrapping complete, create an AGENTS.md file for codex, with all the information, commands , and guidelines codex will need to succeed in his role and a CLAUDE.md file with all the guidelines and information you will need to succeed in your role for this project. Lastly, Created a very detailed TODO.md that details every step from here to launching and MVP, be as detailed as possible and dont be afraid to break down tasks into multiple subtasks. Give it to Codex and as for his feedback, then add any of his suggestion IF youu think they are useful.