// /healthz: a friendly status page for people, JSON for scripts and Render's health check.
// Shows what's running and which features are switched on; never secrets or model names.
import { readFileSync } from "node:fs";
import path from "node:path";
import { appRoot, cloudflareAccountId, cloudflareApiToken, companionGroqKey, companionModelApiUrl, moderationModel, retentionDays, textProviderKey } from "./config.mjs";
import { database } from "./database.mjs";
import { firebaseAuthEnabled } from "./firebaseAuth.mjs";
import { firestoreAdminEnabled } from "./firestoreAdmin.mjs";

const startedAt = new Date();
const version = (() => {
  const commit = process.env.RENDER_GIT_COMMIT || process.env.GIT_COMMIT || "";
  if (commit) return commit.slice(0, 7);
  try { return JSON.parse(readFileSync(path.join(appRoot, "package.json"), "utf8")).version; } catch { return "dev"; }
})();

function databaseCheck() {
  const began = performance.now();
  try {
    database.prepare("SELECT 1").get();
    return { ok: true, ms: Math.round((performance.now() - began) * 10) / 10 };
  } catch {
    return { ok: false, ms: null };
  }
}

export function healthReport() {
  const db = databaseCheck();
  const uptimeSeconds = Math.round(process.uptime());
  return {
    status: db.ok ? "ok" : "degraded",
    service: "Manasika API",
    version,
    startedAt: startedAt.toISOString(),
    uptimeSeconds,
    checks: { database: db.ok ? "ok" : "unavailable", databaseMs: db.ms },
    features: {
      companion: companionGroqKey || companionModelApiUrl ? "ai" : "offline-notes",
      art: Boolean(cloudflareAccountId && cloudflareApiToken),
      writing: Boolean(textProviderKey),
      moderation: moderationModel !== "off" && Boolean(companionGroqKey || textProviderKey),
      accounts: firebaseAuthEnabled(),
      community: firestoreAdminEnabled,
    },
    archiveDays: retentionDays,
  };
}

function formatUptime(seconds) {
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3_600);
  const minutes = Math.floor((seconds % 3_600) / 60);
  return days ? `${days}d ${hours}h` : hours ? `${hours}h ${minutes}m` : `${minutes}m ${seconds % 60}s`;
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function healthPage(report) {
  const ok = report.status === "ok";
  const feature = (label, on, detail) => `<li class="${on ? "on" : "off"}"><span class="dot" aria-hidden="true"></span><b>${label}</b><small>${escapeHtml(detail)}</small></li>`;
  const { features } = report;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Manasika API · ${ok ? "All systems go" : "Degraded"}</title>
<style>
  :root { --ink:#33313b; --soft:#65616d; --lav:#6a5689; --lavp:#eee9f7; --sage:#4f664f; --sagep:#e9f0e5; --rose:#a3473f; --line:#e9e4df; --cream:#faf8f5; }
  @media (prefers-color-scheme: dark) { :root { --ink:#f2eef7; --soft:#bdb6c8; --lav:#c9b8ec; --lavp:#2c2638; --sage:#a9c9a5; --sagep:#22301f; --line:#3a3446; --cream:#17151c; } }
  * { box-sizing: border-box; }
  body { margin:0; min-height:100vh; display:grid; place-items:center; padding:24px 16px; background:radial-gradient(circle at 20% 0%, var(--lavp), transparent 55%), var(--cream); color:var(--ink); font:15px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { width:min(560px, 100%); }
  .brand { display:flex; align-items:center; gap:10px; letter-spacing:.14em; font-weight:700; font-size:13px; color:var(--lav); text-transform:uppercase; }
  .brand i { width:28px; height:28px; border-radius:9px; background:linear-gradient(135deg, #d9a7ac, #b7a7d9); display:inline-block; }
  h1 { font:400 clamp(30px, 6vw, 42px)/1.1 Georgia, "DM Serif Display", serif; margin:18px 0 6px; }
  .status { display:inline-flex; align-items:center; gap:8px; padding:6px 12px; border-radius:999px; font-weight:700; font-size:13px; background:${ok ? "var(--sagep)" : "#fbeceb"}; color:${ok ? "var(--sage)" : "var(--rose)"}; }
  .status .dot { width:8px; height:8px; border-radius:50%; background:currentColor; animation:pulse 2s ease-in-out infinite; }
  @keyframes pulse { 50% { opacity:.35; } }
  @media (prefers-reduced-motion: reduce) { .status .dot { animation:none; } }
  .card { margin-top:22px; padding:20px; border:1px solid var(--line); border-radius:20px; background:color-mix(in srgb, var(--cream) 85%, white); }
  .stats { display:grid; grid-template-columns:repeat(3, 1fr); gap:12px; }
  .stats div { display:grid; gap:2px; }
  .stats small, li small { color:var(--soft); font-size:12px; }
  .stats b { font-size:18px; font-variant-numeric:tabular-nums; }
  ul { list-style:none; margin:0; padding:0; display:grid; gap:10px; }
  li { display:grid; grid-template-columns:12px 1fr; column-gap:10px; align-items:center; }
  li small { grid-column:2; }
  li .dot { width:10px; height:10px; border-radius:50%; background:var(--sage); }
  li.off .dot { background:var(--line); border:1px solid var(--soft); }
  li.off b { color:var(--soft); }
  h2 { font-size:13px; letter-spacing:.12em; text-transform:uppercase; color:var(--lav); margin:0 0 14px; }
  footer { margin-top:18px; color:var(--soft); font-size:12px; display:flex; flex-wrap:wrap; gap:6px 14px; }
  code { font-family:ui-monospace, SFMono-Regular, Menlo, monospace; font-size:12px; }
  a { color:var(--lav); }
  @media (max-width:420px) { .stats { grid-template-columns:1fr 1fr; } }
</style>
</head>
<body>
<main>
  <div class="brand"><i aria-hidden="true"></i> Manasika · mind, kindness, hope</div>
  <h1>${ok ? "All systems go." : "Running, with a hiccup."}</h1>
  <span class="status" role="status"><span class="dot" aria-hidden="true"></span>${ok ? "API healthy" : "Database unavailable"}</span>
  <section class="card stats" aria-label="Service">
    <div><small>Uptime</small><b>${formatUptime(report.uptimeSeconds)}</b></div>
    <div><small>Database</small><b>${report.checks.database === "ok" ? `${report.checks.databaseMs} ms` : "—"}</b></div>
    <div><small>Version</small><b><code>${escapeHtml(report.version)}</code></b></div>
  </section>
  <section class="card" aria-labelledby="features">
    <h2 id="features">What’s switched on</h2>
    <ul>
      ${feature("AI Companion", true, features.companion === "ai" ? "Live AI replies with safety checks" : "Offline replies from curated support notes")}
      ${feature("My Art", features.art, features.art ? "Image generation is available" : "Needs Cloudflare Workers AI keys")}
      ${feature("My Music & My Stories", features.writing, features.writing ? "Lyrics and story writing are available" : "Needs a Groq API key")}
      ${feature("Content moderation", features.moderation, features.moderation ? "Model-based moderation on top of rule-based guardrails" : "Rule-based guardrails only")}
      ${feature("Accounts", features.accounts, features.accounts ? "Firebase sign-in is trusted by the API" : "Guest mode — see TODO.md to switch on")}
      ${feature("Shared community", features.community, features.community ? "Moderated posts are published to Firestore" : "Community is a private journal for now")}
    </ul>
  </section>
  <footer>
    <span>Started ${escapeHtml(report.startedAt.replace("T", " ").slice(0, 16))} UTC</span>
    <span>Generated art kept ${report.archiveDays} days</span>
    <span>Machine-readable: <a href="?format=json"><code>/healthz?format=json</code></a></span>
  </footer>
</main>
</body>
</html>`;
}
