#!/usr/bin/env node
/**
 * Agent bootstrap: prompts for inputs, optionally provisions Cloudflare resources via wrangler,
 * patches config files, and installs deps. Node 18+ recommended.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import readline from "node:readline";

const ROOT = process.cwd();
const API_DIR = path.join(ROOT, "api");
const WEB_DIR = path.join(ROOT, "web");

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (ans) => { rl.close(); resolve(ans.trim()); }));
}

function log(s) { console.log(s); }
function warn(s) { console.warn(s); }
function err(s) { console.error(s); }

async function exists(p) {
  try { await fs.access(p); return true; } catch { return false; }
}

function sh(cmd, args, opts={}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "pipe", shell: false, ...opts });
    let out = ""; let eout = "";
    child.stdout.on("data", d => out += d.toString());
    child.stderr.on("data", d => eout += d.toString());
    child.on("close", code => {
      if (code === 0) resolve({ code, out, eout });
      else reject(new Error(`Command failed: ${cmd} ${args.join(" ")}\n${eout || out}`));
    });
  });
}

async function replaceInFile(file, replacements) {
  let text = await fs.readFile(file, "utf8");
  for (const [from, to] of Object.entries(replacements)) {
    const re = new RegExp(from.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    text = text.replace(re, to);
  }
  await fs.writeFile(file, text, "utf8");
}

async function commentToggleInToml(file, key, enable) {
  // Naive toggle: looks for lines starting with "#[[<key>]]" or "[[<key>]]" and toggles comment.
  let lines = (await fs.readFile(file, "utf8")).split("\n");
  const keyPattern = new RegExp(`^#?\\s*\\[\\[${key}\\]\\]`);
  lines = lines.map(line => {
    if (keyPattern.test(line)) {
      if (enable) return line.replace(/^#\s*/, "");
      else if (!line.trimStart().startsWith("#")) return "# " + line;
    }
    return line;
  });
  await fs.writeFile(file, lines.join("\n"), "utf8");
}

async function main() {
  log("== Agent Bootstrap ==");
  const projectName = (await ask("Project name (kebab-case) [myapp]: ")) || "myapp";
  const includeWeb = ((await ask("Include web UI (Vite/React)? [y/N]: ")).toLowerCase() || "n").startsWith("y");
  const useD1 = ((await ask("Use D1 database? [Y/n]: ")).toLowerCase() || "y").startsWith("y");
  const useKV = ((await ask("Use KV? [y/N]: ")).toLowerCase() || "n").startsWith("y");
  const useR2 = ((await ask("Use R2? [y/N]: ")).toLowerCase() || "n").startsWith("y");
  const useQueues = ((await ask("Use Queues? [y/N]: ")).toLowerCase() || "n").startsWith("y");
  const cron = await ask("Cron schedule (e.g., '*/5 * * * *') or blank for none: ");
  const autoProvision = ((await ask("Auto-provision resources via wrangler? [Y/n]: ")).toLowerCase() || "y").startsWith("y");
  let useToken = false;
  let token = "";
  if (autoProvision) {
    const m = (await ask("Authenticate with API token (preferred headless) or wrangler login? [token/login]: ")).toLowerCase();
    if (m.startsWith("t")) {
      useToken = true;
      token = await ask("Enter Cloudflare API Token (never committed): ");
      if (!token) {
        warn("No token provided. Falling back to `wrangler login`.");
        useToken = false;
      } else {
        process.env.CLOUDFLARE_API_TOKEN = token;
      }
    }
  }

  // Save config
  const cfg = { projectName, includeWeb, useD1, useKV, useR2, useQueues, cron, autoProvision };
  await fs.writeFile(path.join(ROOT, "project.config.json"), JSON.stringify(cfg, null, 2), "utf8");

  // Replace placeholders in api files
  if (!(await exists(API_DIR))) throw new Error("Missing ./api directory. Did you unzip the template correctly?");
  const apiPkg = path.join(API_DIR, "package.json");
  const wranglerToml = path.join(API_DIR, "wrangler.toml");
  await replaceInFile(apiPkg, { "{{PROJECT_NAME}}": projectName, "{{D1_NAME}}": `${projectName}-db` });
  await replaceInFile(wranglerToml, { "{{PROJECT_NAME}}": projectName, "{{D1_NAME}}": `${projectName}-db` });

  // Toggle optional blocks in wrangler.toml by uncommenting if enabled
  if (useKV) await commentToggleInToml(wranglerToml, "kv_namespaces", true);
  if (useR2) await commentToggleInToml(wranglerToml, "r2_buckets", true);
  if (useQueues) await commentToggleInToml(wranglerToml, "queues.producers", true);
  if (useQueues) await commentToggleInToml(wranglerToml, "queues.consumers", true);

  // Add cron if provided
  if (cron) {
    let toml = await fs.readFile(wranglerToml, "utf8");
    if (!/triggers\s*=\s*{/.test(toml)) {
      toml += `\ntriggers = { crons = ["${cron}"] }\n`;
    } else {
      toml = toml.replace(/triggers\s*=\s*{[^}]*}/, (m) => {
        if (!/crons\s*=/.test(m)) return `triggers = { crons = ["${cron}"] }`;
        return m.replace(/\[(.*?)\]/, (n) => n.replace(/\]$/, `, "${cron}"]`));
      });
    }
    await fs.writeFile(wranglerToml, toml, "utf8");
  }

  // Provision resources via wrangler
  if (autoProvision) {
    // Ensure wrangler
    try {
      await sh("wrangler", ["-v"]);
    } catch {
      warn("wrangler not found. Installing locally...");
      await sh("npm", ["i", "-g", "wrangler"]);
    }

    if (!useToken) {
      log("Opening wrangler login...");
      try {
        await sh("wrangler", ["login"]);
      } catch (e) {
        warn("wrangler login failed or canceled; you can still proceed but resource creation may fail.");
      }
    }

    // whoami
    try {
      const who = await sh("wrangler", ["whoami"]);
      log(who.out || who.eout);
    } catch {}

    // D1
    if (useD1) {
      log(`Creating D1 database ${projectName}-db ...`);
      try {
        const res = await sh("wrangler", ["d1", "create", `${projectName}-db`]);
        const out = res.out || res.eout;
        const match = out.match(/Database ID:\s*([0-9a-f-]+)/i) || out.match(/"uuid":\s*"([0-9a-f-]+)"/i);
        const dbId = match ? match[1] : "{{D1_ID}}";
        await replaceInFile(wranglerToml, { "{{D1_ID}}": dbId });
        log("D1 created: " + dbId);
      } catch (e) {
        warn(`Could not create D1 automatically. Please update wrangler.toml manually.\n${e.message}`);
      }
    }

    // KV
    if (useKV) {
      log(`Creating KV namespace ${projectName}-kv ...`);
      try {
        const res = await sh("wrangler", ["kv", "namespace", "create", `${projectName}-kv`]);
        const out = res.out || res.eout;
        const idMatch = out.match(/id:\s*([a-zA-Z0-9_-]+)/) || out.match(/"id":"([^"]+)"/);
        const id = idMatch ? idMatch[1] : "{{KV_ID}}";
        await replaceInFile(wranglerToml, { "{{KV_ID}}": id });
        log("KV namespace created: " + id);
      } catch (e) {
        warn(`Could not create KV automatically.\n${e.message}`);
      }
    }

    // R2
    if (useR2) {
      log(`Creating R2 bucket ${projectName}-assets ...`);
      try {
        await sh("wrangler", ["r2", "bucket", "create", `${projectName}-assets`]);
        await replaceInFile(wranglerToml, { "{{R2_BUCKET}}": `${projectName}-assets` });
        log("R2 bucket created.");
      } catch (e) {
        warn(`Could not create R2 automatically.\n${e.message}`);
      }
    }

    // Queues
    if (useQueues) {
      log(`Creating Queue ${projectName}-jobs ...`);
      try {
        await sh("wrangler", ["queues", "create", `${projectName}-jobs`]);
        await replaceInFile(wranglerToml, { "{{QUEUE_NAME}}": `${projectName}-jobs` });
        log("Queue created.");
      } catch (e) {
        warn(`Could not create Queue automatically.\n${e.message}`);
      }
    }
  }

  // Install deps
  log("Installing API dependencies...");
  try { await sh("npm", ["i"], { cwd: API_DIR }); } catch (e) { warn("API deps install failed: " + e.message); }

  if (includeWeb) {
    if (!(await exists(WEB_DIR))) {
      // If web wasn't included by default, create a minimal Vite app here
      await fs.mkdir(WEB_DIR, { recursive: true });
      await fs.writeFile(path.join(WEB_DIR, "package.json"), JSON.stringify({
        name: `${projectName}-web`,
        private: true,
        version: "0.1.0",
        type: "module",
        scripts: { dev: "vite", build: "vite build", preview: "vite preview" },
        dependencies: { react: "^18.3.1", "react-dom": "^18.3.1" },
        devDependencies: { vite: "^5.4.0", typescript: "^5.5.4", "@types/react": "^18.3.3", "@types/react-dom": "^18.3.0" }
      }, null, 2), "utf8")
      await fs.writeFile(path.join(WEB_DIR, "index.html"), `<!doctype html>
<html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>${projectName}</title></head>
<body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>`)
      await fs.mkdir(path.join(WEB_DIR, "src"), exist_ok=True)
      await fs.writeFile(path.join(WEB_DIR, "src", "main.tsx"), `import React from 'react';import { createRoot } from 'react-dom/client';import App from './App';createRoot(document.getElementById('root')!).render(<App/>);`)
      await fs.writeFile(path.join(WEB_DIR, "src", "App.tsx"), `import React, { useEffect, useState } from 'react';
export default function App(){
  const [health,setHealth]=useState<any>(null);
  useEffect(()=>{ fetch(import.meta.env.VITE_API_URL ?? "/api/health").then(r=>r.json()).then(setHealth).catch(()=>setHealth({ok:false})) },[]);
  return <div style={{fontFamily:"system-ui", padding:24}}>
    <h1>${projectName}</h1>
    <p>Web is live. API health below:</p>
    <pre>{JSON.stringify(health,null,2)}</pre>
  </div>
}`)
      await fs.writeFile(path.join(WEB_DIR, "tsconfig.json"), JSON.stringify({ compilerOptions: { target: "ES2022", lib:["ES2022","DOM"], jsx: "react-jsx", module: "ESNext", moduleResolution: "Bundler", skipLibCheck: true }}, null, 2))
      await fs.writeFile(path.join(WEB_DIR, "vite.config.ts"), `import { defineConfig } from 'vite';export default defineConfig({});`)
    }
    log("Installing web dependencies...");
    try { await sh("npm", ["i"], { cwd: WEB_DIR }); } catch (e) { warn("Web deps install failed: " + e.message); }
  }

  // DB migrations
  if (useD1) {
    try {
      log("Generating and applying D1 migrations...");
      await sh("npm", ["run", "migrate:generate"], { cwd: API_DIR });
      await sh("npm", ["run", "migrate:apply"], { cwd: API_DIR });
    } catch (e) {
      warn("Migration steps could not complete automatically (likely missing D1 binding). You can run them after setting the DB binding.");
    }
  }

  log("\n== Done ==");
  log(`Project '${projectName}' wired. Next steps:`);
  log(`- cd api && npm run dev   # start API locally`);
  if (includeWeb) log(`- cd web && npm run dev   # start web locally`);
  log(`- cd api && npm run deploy # deploy to Cloudflare`);
}

main().catch(e => { err(e.stack || e.message); process.exit(1); });
