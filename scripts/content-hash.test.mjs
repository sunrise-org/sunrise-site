import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { contentHash } from "./content-hash.mjs";

const site = (files) => {
  const dir = mkdtempSync(join(tmpdir(), "hash-"));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, "dist", name, ".."), { recursive: true });
    writeFileSync(join(dir, "dist", name), text);
  }
  writeFileSync(join(dir, "Caddyfile"), files.Caddyfile ?? ":8080");
  return contentHash(join(dir, "dist"), join(dir, "Caddyfile"));
};

test("any other change in a page, a file's name or the Caddyfile changes the hash", () => {
  const base = site({ "index.html": "a", "docs/x.html": "b" });
  assert.notEqual(base, site({ "index.html": "a!", "docs/x.html": "b" }));
  assert.notEqual(base, site({ "index.html": "a", "docs/y.html": "b" }));
  assert.notEqual(base, site({ "index.html": "a", "docs/x.html": "b", Caddyfile: ":9090" }));
});
