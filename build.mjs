// LET'S NOT TALK ABOUT WORK. — build step (zero dependencies)
//
// Copies /public to /dist, then writes one tiny static page per question at
// /q/<ID>.html so that shared links (e.g. https://your-domain/q/H-012) open that
// exact question AND unfurl in group chats with the question as the preview title.
//
// The site's absolute URL is needed for social previews (og:image must be absolute).
// It's resolved, in order, from:
//   1. SITE_URL                        (set this if you use a custom domain)
//   2. VERCEL_PROJECT_PRODUCTION_URL   (set automatically by Vercel)
//   3. VERCEL_URL                      (set automatically by Vercel, per deployment)
// The app itself never hardcodes a domain: share links are built in the browser
// from window.location, so they always point at whatever domain is serving it.

import { promises as fs } from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const pub = path.join(root, "public");
const dist = path.join(root, "dist");

const host = process.env.SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || "";
const origin = host ? (host.startsWith("http") ? host : `https://${host}`).replace(/\/$/, "") : "";

async function copyDir(src, dst) {
  await fs.mkdir(dst, { recursive: true });
  for (const e of await fs.readdir(src, { withFileTypes: true })) {
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) await copyDir(s, d); else await fs.copyFile(s, d);
  }
}
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

await fs.rm(dist, { recursive: true, force: true });
await copyDir(pub, dist);

// load the content bank exactly as the browser does
const sandbox = { window: {} };
vm.runInNewContext(await fs.readFile(path.join(pub, "prompts.js"), "utf8"), sandbox);
const { prompts, modes, archived = [] } = sandbox.window.EST_CONTENT;
const allPrompts = [...prompts, ...archived];

const ids = new Set();
for (const p of allPrompts) {
  if (ids.has(p.id)) throw new Error(`Duplicate prompt ID: ${p.id}`);
  if (!modes[p.m]) throw new Error(`Unknown mode for ${p.id}`);
  ids.add(p.id);
}

const template = await fs.readFile(path.join(pub, "index.html"), "utf8");
const fill = (vals) => template.replace(/%%(\w+)%%/g, (_, k) => (k in vals ? vals[k] : ""));

const DESC = "Same friends. Different conversations. A social game for the overly acquainted.";
await fs.writeFile(path.join(dist, "index.html"), fill({
  TITLE: "Let’s not talk about work. — Same friends. Different conversations.",
  OG_TITLE: "Let’s not talk about work.",
  DESC: esc(DESC),
  ORIGIN: origin,
  URL: origin + "/",
  SHARE_STYLE: "path",
  QID: "",
}));

await fs.mkdir(path.join(dist, "q"), { recursive: true });
for (const p of allPrompts) {
  const m = modes[p.m];
  await fs.writeFile(path.join(dist, "q", `${p.id}.html`), fill({
    TITLE: esc(`${p.t} — Let’s not talk about work.`),
    OG_TITLE: esc(`“${p.t}”`),
    DESC: esc(`${m.name} · ${(sandbox.window.EST_CONTENT.kinds[p.k] || {}).name || ""}. Someone thinks your table needs this one. A social game for the overly acquainted.`),
    ORIGIN: origin,
    URL: `${origin}/q/${p.id}`,
    SHARE_STYLE: "path",
    QID: p.id,
  }));
}

console.log(`Built ${prompts.length} prompts across ${Object.keys(modes).length} modes (+${archived.length} archived share links) → dist/ ${origin ? `(origin ${origin})` : "(no origin set: og:image will be relative)"}`);
