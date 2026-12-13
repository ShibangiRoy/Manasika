// Fake Groq + Cloudflare Workers AI for UI tests, so tests never spend real quota.
// Usage: PORT=4399 node tests/fixtures/fake-providers.mjs
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const image = readFileSync(path.join(root, "public", "favicon.png")).toString("base64");
const port = Number(process.env.PORT || 4399);

const chat = (content) => ({ choices: [{ message: { role: "assistant", content }, finish_reason: "stop" }] });

createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => { raw += chunk; });
  req.on("end", () => {
    res.setHeader("Content-Type", "application/json");
    if (req.url === "/healthz") return res.end("{}");
    const body = raw ? JSON.parse(raw) : {};
    if (req.url.includes("/ai/run/")) return res.end(JSON.stringify({ result: { image }, success: true }));
    if (req.url.endsWith("/chat/completions")) {
      if (/safeguard|guard/.test(body.model)) return res.end(JSON.stringify(chat("SAFE")));
      const system = body.messages?.[0]?.content ?? "";
      if (/song lyrics/i.test(system)) return res.end(JSON.stringify(chat("**Title: Walking Home**\n\n**Verse 1**\nThe sky turns pink above the gate\nMy notes are folded, it's not late\n\n**Chorus**\nI'm walking home, I'm walking light")));
      if (/short story/i.test(system)) return res.end(JSON.stringify(chat("# The Note in the Margin\n\nAsha found the note on page forty-two. *Meet me where the light falls*, it said.\n\nShe smiled, and turned the page.")));
      return res.end(JSON.stringify(chat("Here is a gentle next step:\n\n- Take one slow breath.\n- Pick one small task.")));
    }
    res.statusCode = 404;
    res.end("{}");
  });
}).listen(port, "127.0.0.1", () => console.log(`fake providers on ${port}`));
