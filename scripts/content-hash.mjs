// The built site's content hash (every file under dist/ and the Caddyfile, by path and bytes): node scripts/content-hash.mjs [dist] [Caddyfile].
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

export function contentHash(dist, caddyfile) {
  const files = readdirSync(dist, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile())
    .map((e) => join(e.parentPath, e.name))
    .map((f) => [relative(dist, f).split("\\").join("/"), f])
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const all = createHash("sha256");
  for (const [name, path] of [...files, ["Caddyfile", caddyfile]]) {
    all.update(`${name}\0${createHash("sha256").update(readFileSync(path)).digest("hex")}\n`);
  }
  return all.digest("hex");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dist = "dist", caddyfile = "Caddyfile"] = process.argv.slice(2);
  console.log(contentHash(dist, caddyfile));
}
