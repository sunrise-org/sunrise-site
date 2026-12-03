// axe-core on the main pages in both colour schemes, plus script errors, CSP refusals, unhydrated islands and other hosts: node scripts/axe.mjs <base url>.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { launch, open, SIZES, wait } from "./cdp.mjs";
import { ALLOWED_HOSTS } from "./screens.mjs";

export const AXE_PAGES = [
  "/",
  "/es",
  "/docs",
  "/docs/install",
  "/docs/faq",
  "/docs/modding/how-to/content-mods",
  "/mods",
  "/es/mods",
  "/mods/submit",
  "/mods/policy",
  "/releases",
  "/es/releases",
  "/download",
  "/team",
  "/modding-team",
  "/faq",
  "/privacy",
  "/development",
  "/perf",
  "/hub/sign-in",
  "/no-such-page",
];

// Every visible separator glyph that starts its line: something of its line lies after it in the same block, nothing
// before it.
const ORPHAN_SEPARATORS = `(() => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent;
    for (const m of text.matchAll(/[·•|]/g)) {
      const el = n.parentElement;
      if (!el || el.closest("code, pre, kbd, script, style, [hidden], .sr-only, svg")) continue;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") continue;
      const r = document.createRange();
      r.setStart(n, m.index);
      r.setEnd(n, m.index + 1);
      const box = r.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      // The block that lays the line out, and every other glyph-bearing box in it on the same line.
      let block = el;
      while (block.parentElement && ["inline", "inline-flex", "contents"].includes(getComputedStyle(block).display) ) block = block.parentElement;
      const mid = box.top + box.height / 2;
      const peers = [];
      const w = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      for (let t = w.nextNode(); t; t = w.nextNode()) {
        if (!t.textContent.trim() || t.parentElement?.closest(".sr-only")) continue;
        const rr = document.createRange();
        rr.selectNodeContents(t);
        for (const rect of rr.getClientRects()) if (rect.width && rect.top < mid && rect.bottom > mid) peers.push(rect);
      }
      for (const img of block.querySelectorAll("svg, img")) {
        const rect = img.getBoundingClientRect();
        if (rect.width && rect.top < mid && rect.bottom > mid) peers.push(rect);
      }
      const before = peers.some((p) => p.right <= box.left + 0.5 && p.left < box.left - 0.5);
      const after = peers.some((p) => p.left >= box.right - 0.5 && p.right > box.right + 0.5);
      if (before || !after) continue;
      out.push({ mark: m[0], where: "starts", in: block.tagName.toLowerCase() + (block.className && typeof block.className === "string" ? "." + block.className.split(/\\s+/).slice(0, 2).join(".") : ""), text: block.textContent.replace(/\\s+/g, " ").trim().slice(0, 60) });
    }
  }
  return out;
})()`;

const base = process.argv[2] || "http://127.0.0.1:39801";
const own = new URL(base).host;
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const cdp = await launch({ port: 39894 });
const problems = [];
const notes = new Set();
let current = "";
cdp.on("Runtime.exceptionThrown", (p) => problems.push(`${current}: script error ${p.exceptionDetails.exception?.description ?? p.exceptionDetails.text}`));
cdp.on("Log.entryAdded", ({ entry }) => {
  if (entry.level !== "error") return;
  // A 404 the page asked for on purpose (the 404 page itself, a registry index that isn't published) isn't a fault.
  if (/status of 404/.test(entry.text)) return;
  // The registry's and the staff dashboards' services answer 503 while they aren't configured, on the live site too.
  if (/status of 503/.test(entry.text) && /\/(api\/mods|staff\/api)\//.test(entry.url ?? "")) {
    notes.add(`${current.split(" ")[0]}: ${new URL(entry.url).pathname} answered 503 (its upstream isn't configured)`);
    return;
  }
  problems.push(`${current}: console ${entry.source} ${entry.text}`);
});
cdp.on("Runtime.consoleAPICalled", ({ type, args }) => {
  if (type === "error") problems.push(`${current}: console.error ${args.map((a) => a.value ?? a.description).join(" ")}`);
});
cdp.on("Network.requestWillBeSent", ({ request }) => {
  const url = new URL(request.url);
  if (!/^(data|blob):/.test(request.url) && url.host !== own && !ALLOWED_HOSTS.has(url.host)) problems.push(`${current}: request to ${url.host}${url.pathname}`);
});

const only = process.env.PAGES?.split(",");
let views = 0;
for (const theme of ["dark", "light"]) {
  for (const path of AXE_PAGES.filter((p) => !only || only.includes(p))) {
    for (const sizeName of ["desktop", "phone"]) {
      current = `${path} ${sizeName} ${theme}`;
      await open(cdp, { base, path, size: SIZES[sizeName], theme });
      await wait(300);
      const { result: islands } = await cdp.send("Runtime.evaluate", {
        expression: "[...document.querySelectorAll('sunrise-island')].filter((el) => !Object.keys(el).some((k) => k.startsWith('__reactContainer'))).map((el) => el.dataset.c)",
        returnByValue: true,
      });
      for (const id of islands.value) problems.push(`${current}: island ${id} never hydrated`);
      // A separator ("·", "•", "|" between items) never starts a line (Felix, 2026-11-23): when a list wraps, the dot
      // stays at the end of the line before, never alone at the start of the next.
      const { result: orphans } = await cdp.send("Runtime.evaluate", { expression: ORPHAN_SEPARATORS, returnByValue: true });
      for (const o of orphans.value) problems.push(`${current}: a "${o.mark}" ${o.where} a line in ${o.in}: "${o.text}"`);
      await cdp.send("Runtime.evaluate", { expression: axe });
      const { result } = await cdp.send("Runtime.evaluate", {
        expression:
          "axe.run(document, { resultTypes: ['violations'] }).then((r) => JSON.stringify(r.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.map((n) => n.target.join(' ') + (v.id === 'color-contrast' ? ` (${n.any[0]?.message ?? ''})` : '')).slice(0, 5) }))))",
        awaitPromise: true,
      });
      for (const v of JSON.parse(result.value)) problems.push(`${current}: ${v.id} (${v.impact}) ${v.help} at ${v.nodes.join(", ")}`);
      views += 1;
    }
  }
}
cdp.close();
console.log(`axe: ${views} page views, ${problems.length} problems`);
for (const n of notes) console.log(`  note: ${n}`);
for (const p of problems) console.log(`  ${p}`);
process.exit(problems.length ? 1 : 0);
