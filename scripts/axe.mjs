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
