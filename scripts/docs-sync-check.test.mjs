import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { book } from "../components/modding-docs.ts";
import { readBookRedirects, siteRedirects } from "./book-redirects.mjs";
import { allRedirects, compare, playerDocs, playerLinks } from "./docs-sync-check.mjs";

const source = { repo: "sunrise-org/sunrise", commit: "0".repeat(40), path: "docs/modding/src" };
const old = book(
  {
    "introduction.md": "# Intro\n\nSee [moving](how-to/moving.md#the-part) and [generated](reference/tables.md).\n",
    "how-to/moving.md": "# Moving\n\n## The part\n\nText.\n",
  },
  source,
);

test("a page that leaves the book without a redirect fails, with the line to add", () => {
  const now = book({ "introduction.md": "# Intro\n\nSee [generated](reference/tables.md).\n", "how-to/moved.md": "# Moved\n" }, source);
  const { failures } = compare(old, now, {});
  assert.match(failures.join("\n"), /\n {2}"how-to\/moving": "",/);
  assert.deepEqual(compare(old, now, { "/docs/modding/how-to/moving": "/docs/modding/how-to/moved" }).failures, []);
});

test("a new link to a missing page or anchor fails; one the old book had already is only carried", () => {
  const now = book(
    {
      "introduction.md": "# Intro\n\nSee [moving](how-to/moving.md#a-part-that-went) and [generated](reference/tables.md) and [gone](start/gone.md).\n",
      "how-to/moving.md": "# Moving\n\n## The part\n",
    },
    source,
  );
  const { failures, carried } = compare(old, now, {});
  const text = failures.join("\n");
  assert.match(text, /how-to\/moving\.md#a-part-that-went names an anchor/);
  assert.match(text, /start\/gone\.md names a page the copy doesn't have/);
  assert.doesNotMatch(text, /reference\/tables\.md/);
  assert.deepEqual(carried, ["introduction.md: reference/tables.md names a page the copy doesn't have"]);
});

test("an unchanged book passes", () => {
  assert.deepEqual(compare(old, old, {}).failures, []);
});

test("root-relative book links are checked against the copy's routes and site heading ids", () => {
  const now = book(
    {
      "introduction.md":
        "# Intro\n\n[ok](/docs/modding/how-to/moving#the-part) [ok too](/docs/modding/how-to/moving/) [gone](/docs/modding/how-to/gone) [no anchor](/docs/modding/how-to/moving#nope) [site](/docs/install#x)\n",
      "how-to/moving.md": "# Moving\n\n## The part\n",
    },
    source,
  );
  assert.deepEqual(now.problems, [
    "introduction.md: /docs/modding/how-to/gone names a page the copy doesn't have",
    "introduction.md: /docs/modding/how-to/moving#nope names an anchor how-to/moving.md doesn't have",
  ]);
  assert.match(compare(book({ "introduction.md": "# Intro\n", "how-to/moving.md": "# Moving\n" }, source), now, {}).failures.join("\n"), /how-to\/gone/);
});

const wasm = book({ "introduction.md": "# Intro\n", "how-to/wasm-mods.md": "# Wasm\n", "how-to/native-mods.md": "# Native\n\n## The crate\n" }, source);
const native = book({ "introduction.md": "# Intro\n", "how-to/native-mods.md": "# Native\n\n## The crate\n" }, source);
const sent = Object.fromEntries(siteRedirects({ "how-to/wasm-mods": "how-to/native-mods" }));

test("a sync that removes a page fails unless the book's redirects file has its entry", () => {
  assert.match(compare(wasm, native, {}).failures.join("\n"), /docs\/modding\/redirects\.json needs:\n {2}"how-to\/wasm-mods": "",/);
  assert.deepEqual(compare(wasm, native, sent).failures, []);
});

test("a redirect the old book had must still be served, or its address must be a page again", () => {
  const before = { ...native, redirects: Object.entries(sent) };
  assert.match(compare(before, native, {}).failures.join("\n"), /\/docs\/modding\/how-to\/wasm-mods -> \/docs\/modding\/how-to\/native-mods/);
  assert.deepEqual(compare(before, native, sent).failures, []);
  assert.deepEqual(compare(before, wasm, {}).failures, []);
});

test("a player doc may link to a removed page through its redirect, but not to one with none or to a missing anchor", () => {
  const docs = { "content/docs/mod-code.md": "See [wasm](/docs/modding/how-to/wasm-mods) and [the crate](/docs/modding/how-to/native-mods#the-crate).\n" };
  assert.deepEqual(playerLinks(docs, native, sent), []);
  assert.deepEqual(compare(native, { ...native, players: docs }, sent).failures, []);
  assert.match(playerLinks(docs, native, {}).join(), /how-to\/wasm-mods names no page of the book/);
  const anchored = { "content/docs/test-a-mod.md": "[x](/docs/modding/how-to/wasm-mods#the-crate) [y](/docs/modding/how-to/wasm-mods#gone)\n" };
  assert.deepEqual(playerLinks(anchored, native, sent), ["content/docs/test-a-mod.md: /docs/modding/how-to/wasm-mods#gone names an anchor /docs/modding/how-to/native-mods doesn't have"]);
  assert.match(playerLinks({ "content/docs/x.md": "[x](/docs/modding/how-to/wasm-mods)\n" }, native, { "/docs/modding/how-to/wasm-mods": "/docs" }).join(), /its redirect goes to \/docs\//);
});

test("every player doc link into the copied book reaches a page", () => {
  const root = join(import.meta.dirname, "..", "content", "docs", "modding");
  const names = readdirSync(root, { recursive: true }).filter((f) => f.endsWith(".md"));
  const copy = book(Object.fromEntries(names.map((f) => [f.replaceAll("\\", "/"), readFileSync(join(root, f), "utf8")])), JSON.parse(readFileSync(join(root, "source.json"), "utf8")));
  assert.deepEqual(playerLinks(playerDocs(), copy, allRedirects(siteRedirects(readBookRedirects()))), []);
});

test("a link gap a page carries keeps being carried when the page moves under a redirect, and not when it moves without one", () => {
  const hooks = (file) => book({ "introduction.md": "# Intro\n", [file]: "# Hooks\n\nSee [notes](../../reference/hook-notes.md#x).\n" }, source);
  const before = hooks("how-to/entities/named-hook-points.md");
  const now = hooks("how-to/entities/entity-hooks.md");
  const moved = Object.fromEntries(siteRedirects({ "how-to/entities/named-hook-points": "how-to/entities/entity-hooks" }));
  assert.deepEqual(compare(before, now, moved).failures, []);
  assert.deepEqual(compare(before, now, moved).carried, ["how-to/entities/entity-hooks.md: ../../reference/hook-notes.md#x names a page the copy doesn't have"]);
  const elsewhere = Object.fromEntries(siteRedirects({ "how-to/entities/named-hook-points": "" }));
  assert.match(compare(before, now, elsewhere).failures.join("\n"), /1 new link problem/);
});
