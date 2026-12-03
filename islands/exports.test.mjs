import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { componentExports, isClientModule, wrapClientModule } from "./exports.mjs";
import { islandRegistry } from "./vite-plugin.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));

test("a client module is one that opens with the directive, comments allowed before it", () => {
  assert.equal(isClientModule('"use client";\nexport function A() {}'), true);
  assert.equal(isClientModule("// note\n/* more */\n'use client'\nexport const A = () => null;"), true);
  assert.equal(isClientModule('import x from "y";\n"use client";'), false);
});

test("component exports are the capitalised functions and consts, the default, and listed names", () => {
  const code = `"use client";
export function Shown() {}
export async function Later() {}
export const Arrow = () => null;
export function useHook() {}
export const LIMIT = 3;
function Inner() {}
export { Inner as Renamed, helper };
export default function Page() {}
`;
  assert.deepEqual(componentExports(code).sort(), ["Arrow", "LIMIT", "Later", "Renamed", "Shown", "default"].sort());
});

test("the server copy wraps each component in island() and keeps the rest", () => {
  const out = wrapClientModule('"use client";\nexport function A() { return null; }\nexport function useB() {}\nexport default function C() {}\n', "components/x");
  assert.match(out, /^function A\(\)/m);
  assert.match(out, /export function useB\(\)/);
  assert.match(out, /^function C\(\)/m);
  assert.match(out, /const __island_A = __island\("components\/x#A", A\);/);
  assert.match(out, /export default __island\("components\/x#default", C\);/);
});

test("the site's registry holds its client components and leaves the perf viewer's to the perf pages", () => {
  const site = islandRegistry(root, "site");
  const perf = islandRegistry(root, "perf");
  assert.match(site, /"components\/site-header#SiteHeader"/);
  assert.match(site, /"components\/releases-live#ReleasesLive"/);
  assert.doesNotMatch(site, /"perf\//);
  assert.match(perf, /"perf\/viewer#default"/);
  assert.doesNotMatch(perf, /"components\//);
});
