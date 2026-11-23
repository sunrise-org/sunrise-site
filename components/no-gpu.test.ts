// The home page's text needs no GPU (Isloka, 2026-11-23): an entrance animation starts its content hidden, so it may
// play only where an earlier visit found hardware WebGL; scripts/no-gpu.mjs checks the built page in a Chrome without it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

const css = readFileSync(new URL("../styles/globals.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

test("every entrance animation that starts its content hidden plays only on a fast renderer", () => {
  // The keyframes that start at opacity 0.
  const hiding = [...css.matchAll(/@keyframes ([\w-]+)\s*\{\s*(?:0%|from)\s*\{[^}]*opacity:\s*0[;\s]/g)].map((m) => m[1]);
  assert.ok(hiding.includes("rise") && hiding.includes("glass-arrive"), hiding.join(", "));
  // Each rule that runs one of them as the page loads. One a script sets after a click (a [data-…] state, such as the
  // docs nav's [data-switched]) or a view transition between two pages animates content already shown, so it isn't an
  // entrance.
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
  const users = rules.filter((r) => !/\[data-|::view-transition/.test(r.selector) && hiding.some((k) => new RegExp(`animation:\\s*${k}\\b`).test(r.body)));
  assert.ok(users.length >= 3, users.map((r) => r.selector).join(" | "));
  for (const r of users) assert.match(r.selector, /^\.fast-renderer\s/, `${r.selector} runs a hiding animation without .fast-renderer`);
});

test("the early script marks a fast renderer only from a stored fast verdict, and nothing without one", () => {
  const source = readFileSync(new URL("../public/renderer.js", import.meta.url), "utf8");
  const run = (session: string | null, local: string | null) => {
    const classes = new Set<string>();
    const store = (v: string | null) => ({ getItem: () => v });
    runInNewContext(source, { document: { documentElement: { classList: { add: (c: string) => classes.add(c) } } }, sessionStorage: store(session), localStorage: store(local) });
    return [...classes];
  };
  assert.deepEqual(run(null, null), [], "a first visit: no animations, no slow page");
  assert.deepEqual(run(null, "fast"), ["fast-renderer"]);
  assert.deepEqual(run("slow", "fast"), ["slow-renderer"], "this tab's verdict wins");
  assert.deepEqual(run("unknown", null), [], "WebGL couldn't tell: no animations");
});
