import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { caddyfile, CF_BEACON, checkRedirects, contentSecurityPolicy, DOC_REDIRECTS, inlineScriptHashes, REDIRECTS, SERVICE_PATHS } from "./caddyfile.mjs";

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
  for (const [from, to] of REDIRECTS) assert.ok(file.includes(`redir ${from} ${to}{query} 308`), from);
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
