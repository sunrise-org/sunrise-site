import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { siteRedirects } from "./book-redirects.mjs";
import {
  BOOK_REDIRECTS,
  caddyfile,
  CF_BEACON,
  checkModPage,
  checkRedirects,
  contentSecurityPolicy,
  DOC_REDIRECTS,
  inlineScriptHashes,
  MOD_ID_PATH,
  MOD_PAGE,
  REDIRECTS,
  SERVICE_PATHS,
} from "./caddyfile.mjs";

test("only inline scripts a browser runs are hashed", () => {
  const html = `<script src="/a.js"></script><script type="application/ld+json">{"a":1}</script><script>run()</script><script type="module">go()</script>`;
  assert.equal(inlineScriptHashes(html).length, 2);
});

test("scripts never get 'unsafe-inline'; only the perf viewer may compile wasm and reach the local capture server", () => {
  const site = contentSecurityPolicy([]);
  const perf = contentSecurityPolicy(["'sha256-x'"], { perf: true });
  assert.match(site, /script-src 'self' https:\/\/static\.cloudflareinsights\.com\/beacon\.min\.js\/(;|$)/);
  assert.doesNotMatch(site, /script-src[^;]*unsafe/);
  assert.doesNotMatch(site, /wasm-unsafe-eval|127\.0\.0\.1/);
  assert.match(perf, /script-src 'self' \S+ 'wasm-unsafe-eval' 'sha256-x'/);
  assert.match(perf, /connect-src 'self' http:\/\/127\.0\.0\.1:\* http:\/\/localhost:\*/);
  for (const policy of [site, perf]) {
    assert.match(policy, /frame-ancestors 'none'/);
    assert.match(policy, /img-src 'self' data: blob: https:\/\/cdn\.playsunrise\.net/);
    assert.match(policy, /font-src 'self'/);
  }
});

test("Cloudflare's injected beacon may load, by path, and reports only to this site", () => {
  const tag = "https://static.cloudflareinsights.com/beacon.min.js/vce701823e78c4301a35b7e07294d87301792088814092";
  assert.ok(tag.startsWith(CF_BEACON) && CF_BEACON.endsWith("/"));
  for (const policy of [contentSecurityPolicy([]), contentSecurityPolicy([], { perf: true })]) {
    assert.ok(policy.includes(`script-src 'self' ${CF_BEACON}`));
    assert.doesNotMatch(policy, /connect-src[^;]*cloudflareinsights/);
  }
});

test("the Caddyfile keeps Next.js's redirects as 308s and hands the server routes to the site service", () => {
  const file = caddyfile({ service: "site-api:8080" });
  for (const [from, to] of REDIRECTS) assert.ok(file.includes(`redir ${from} ${to}{?query} 308`), from);
  // {query} has no leading "?": /roadmap?ref=x would land on /teamref=x. {?query} adds it only when there is one.
  assert.doesNotMatch(file, /[^?]query\}/);
  assert.ok(file.includes(`@service path ${SERVICE_PATHS.join(" ")}`));
  assert.ok(file.includes("reverse_proxy site-api:8080"));
  assert.ok(file.includes("rewrite @shared /perf/c.html"));
  assert.ok(file.includes("try_files {path}.html {path}"));
  assert.ok(file.includes('respond "ok" 200'));
});

test("the service's paths take at most 80 MB of body, whatever the service does", () => {
  const file = caddyfile();
  const block = file.slice(file.indexOf("handle @service {"), file.indexOf("reverse_proxy"));
  assert.match(block, /request_body \{\s*max_size 80MB\s*\}/);
});

test("renamed and retired docs pages redirect once each, to a docs page", () => {
  assert.ok(DOC_REDIRECTS.length >= 150);
  const sources = REDIRECTS.map(([from]) => from);
  assert.equal(new Set(sources).size, sources.length, "a path redirected twice");
  for (const [from, to] of DOC_REDIRECTS) {
    assert.match(from, /^\/docs\/./);
    assert.match(to, /^\/docs(\/|$)/);
    assert.notEqual(from, to);
    assert.ok(!DOC_REDIRECTS.some(([f]) => f === to), `${to} is redirected again`);
  }
});

test("a redirect that would hide a page or land nowhere fails the build", () => {
  const dist = mkdtempSync(join(tmpdir(), "redirects-"));
  mkdirSync(join(dist, "docs"));
  writeFileSync(join(dist, "docs.html"), "");
  writeFileSync(join(dist, "docs", "kept.html"), "");
  assert.deepEqual(checkRedirects(dist, [["/docs/gone", "/docs"]]), []);
  assert.equal(checkRedirects(dist, [["/docs/kept", "/docs"]]).length, 1);
  assert.equal(checkRedirects(dist, [["/docs/gone", "/docs/nowhere"]]).length, 1);
});

test("the book's redirects are served, and each must have lost its page and land on one in the built site", () => {
  for (const r of BOOK_REDIRECTS) assert.ok(REDIRECTS.some(([f, t]) => f === r[0] && t === r[1]), r[0]);
  assert.ok(BOOK_REDIRECTS.every(([from]) => caddyfile().includes(`\tredir ${from} `)));
  const dist = mkdtempSync(join(tmpdir(), "book-redirects-"));
  mkdirSync(join(dist, "docs", "modding", "how-to"), { recursive: true });
  writeFileSync(join(dist, "docs", "modding.html"), "");
  writeFileSync(join(dist, "docs", "modding", "how-to", "native-mods.html"), "");
  const synced = siteRedirects({ "how-to/wasm-mods": "how-to/native-mods", "start/gone": "" });
  assert.deepEqual(checkRedirects(dist, synced), []);
  writeFileSync(join(dist, "docs", "modding", "how-to", "wasm-mods.html"), "");
  assert.match(checkRedirects(dist, synced).join(), /wasm-mods is a page/);
  assert.match(checkRedirects(dist, siteRedirects({ "how-to/gone": "how-to/missing" })).join(), /isn't a page/);
});

test("a mod id with no built page gets the page that reads the registry, before the files are tried", () => {
  const file = caddyfile();
  const route = file.slice(file.indexOf("\troute {"));
  assert.match(route, /@unbuiltMod \{\s*path_regexp \S+\s*not file \{path\}\.html\s*\}\s*rewrite @unbuiltMod \/mods\/registry-page\.html/);
  assert.ok(route.indexOf("rewrite @unbuiltMod") < route.indexOf("try_files"));
  // After the rewrite, in the route, so the header matches the page the address was sent to.
  assert.match(route, /rewrite @unbuiltMod \S+\s*@modPage path \/mods\/registry-page\.html \/mods\/registry-page\s*header @modPage X-Robots-Tag "noindex"/);
  const id = new RegExp(MOD_ID_PATH);
  for (const path of ["/mods/4Vdx2NAo", "/mods/abcdefgh", "/mods/12345678"]) assert.ok(id.test(path), path);
  for (const path of ["/mods", "/mods/", "/mods/registry-page", "/mods/jei", "/mods/sodium_2", "/mods/4Vdx2NAo/edit", "/mods/4Vdx2NAo/opengraph-image", "/mods/../404", "/mods/4Vdx2NAo9"])
    assert.ok(!id.test(path), path);
});

test("the build fails without the page unbuilt mod ids are sent to", () => {
  const dist = mkdtempSync(join(tmpdir(), "mod-page-"));
  assert.equal(checkModPage(dist).length, 1);
  mkdirSync(join(dist, "mods"));
  writeFileSync(join(dist, MOD_PAGE), "");
  assert.deepEqual(checkModPage(dist), []);
});

test("the install scripts and the release keys are served as plain UTF-8 text with a short cache, so curl | sh and irm | iex read them as text", () => {
  const file = caddyfile();
  assert.match(file, /@installers path \/install\.sh \/install\.ps1 \/release-keys\.txt/);
  assert.match(file, /header @installers Content-Type "text\/plain; charset=utf-8"/);
  assert.match(file, /header @installers Cache-Control "public, max-age=300"/);
});
