import assert from "node:assert/strict";
import { test } from "node:test";
import { book } from "../components/modding-docs.ts";
import { bookAddress, bookRedirectProblems, canonical, mergeRedirects, parseBookRedirects, readBookRedirects, sitePath, siteRedirects } from "./book-redirects.mjs";

const FILES = ["SUMMARY.md", "introduction.md", "start/first-mod.md", "concepts/native-route.md", "concepts/native-route/8-wasmtime.md"];

test("a book address is the page's site path under /docs/modding", () => {
  const { pages } = book(Object.fromEntries(FILES.map((f) => [f, "# T\n"])), { repo: "o/r", commit: "c", path: "docs/modding/src" });
  assert.deepEqual(
    FILES.filter((f) => f !== "SUMMARY.md").map((f) => sitePath(bookAddress(f))),
    [...pages.keys()].map((slug) => `/docs/${slug}`),
  );
});

test("the file must be plain addresses, each once, in the game's canonical form", () => {
  const ok = '{\n  "how-to/wasm-mods": "how-to/native-mods",\n  "start/gone": ""\n}\n';
  assert.deepEqual(parseBookRedirects(ok), { "how-to/wasm-mods": "how-to/native-mods", "start/gone": "" });
  assert.equal(canonical(parseBookRedirects(ok)), ok);
  assert.deepEqual(parseBookRedirects("{}\n"), {});
  for (const bad of [
    '{\n  "start/b": "",\n  "start/a": ""\n}\n',
    '{\n  "start/a": "",\n  "start/a": "start/first-mod"\n}\n',
    '{"start/a": ""}\n',
    '{\n  "start/a b": ""\n}\n',
    '{\n  "/docs/start/a": ""\n}\n',
    '{\n  "start/a": "start/first-mod {\\n}"\n}\n',
    '{\n  "start/a": 1\n}\n',
    "[]\n",
    "not json",
  ])
    assert.throws(() => parseBookRedirects(bad), /redirects\.json/, bad);
  assert.equal(canonical({ "9": "", a: "" }), '{\n  "9": "",\n  "a": ""\n}\n');
});

test("an entry must leave no page hidden and land on a page", () => {
  assert.deepEqual(bookRedirectProblems({ "how-to/wasm-mods": "start/first-mod", "start/gone": "" }, FILES), []);
  assert.match(bookRedirectProblems({ "start/first-mod": "" }, FILES).join(), /is a page of the book/);
  assert.match(bookRedirectProblems({ "start/gone": "start/missing" }, FILES).join(), /not a page of the book/);
  assert.match(bookRedirectProblems({ "start/gone": "concepts/native-route/8-wasmtime" }, FILES).join(), /not a page of the book/);
});

test("lists that send a path to two places clash; the same redirect twice is one", () => {
  assert.deepEqual(mergeRedirects({ a: [["/x", "/y"]], b: [["/x", "/y"], ["/z", "/y"]] }), [["/x", "/y"], ["/z", "/y"]]);
  assert.throws(() => mergeRedirects({ a: [["/x", "/y"]], b: [["/x", "/w"]] }), /\/x goes to \/y \(a\) and to \/w \(b\)/);
});

test("the copy of the book carries its redirects file", () => {
  for (const [from, to] of siteRedirects(readBookRedirects())) {
    assert.match(from, /^\/docs\/modding\/./);
    assert.match(to, /^\/docs\/modding(\/|$)/);
  }
});
