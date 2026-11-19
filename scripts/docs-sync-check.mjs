// Checks a synced modding book against the one it replaces, before a sync PR is opened:
//   node scripts/docs-sync-check.mjs <base-commit>
// <base-commit> is the sunny commit the sync started from; the new book is content/docs/modding on disk. It fails when
// - a page of the old book has no page in the new one and no entry in scripts/doc-redirects.json (it prints the
//   lines to add), or
// - the new book has a link problem the old one didn't (components/modding-docs.ts's `problems`: a link to a page
//   the copy lacks, which would fall back to GitHub, or to an anchor its target lacks, which would be dropped).
// Problems the old book already had are reported, not failed, so one sync never blocks on an older one's gaps.
// The built site's redirects are checked by scripts/caddyfile.mjs (a redirect must not hide a page and must land on one).
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { book } from "../components/modding-docs.ts";

const SITE = join(import.meta.dirname, "..");
const DIR = "content/docs/modding";

export function compare(before, after, redirects) {
  const failures = [];
  const missing = [...before.pages.keys()].filter((slug) => !after.pages.has(slug) && !(`/docs/${slug}` in redirects));
  if (missing.length)
    failures.push(
      `${missing.length} page(s) of the old book have no page and no redirect; add to scripts/doc-redirects.json:\n` +
        missing.map((slug) => `  "/docs/${slug}": "/docs/modding",`).join("\n"),
    );
  const known = new Set(before.problems);
  const added = after.problems.filter((p) => !known.has(p));
  if (added.length) failures.push(`${added.length} new link problem(s):\n${added.map((p) => `  ${p}`).join("\n")}`);
  return { failures, carried: after.problems.filter((p) => known.has(p)) };
}

// content/docs/modding as the content collection sees it: every .md file by its path inside the folder.
function filesOnDisk() {
  const files = {};
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, e.name);
      if (e.isDirectory()) walk(path);
      else if (e.isFile() && e.name.endsWith(".md")) files[relative(join(SITE, DIR), path).split(sep).join("/")] = readFileSync(path, "utf8");
    }
  };
  walk(join(SITE, DIR));
  return { files, source: JSON.parse(readFileSync(join(SITE, DIR, "source.json"), "utf8")) };
}

function filesAt(commit) {
  const git = (...args) => execFileSync("git", ["-C", SITE, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  const files = {};
  for (const path of git("ls-tree", "-r", "-z", "--name-only", commit, "--", DIR).split("\0").filter(Boolean)) {
    const name = path.slice(path.indexOf(`${DIR}/`) + DIR.length + 1);
    if (name.endsWith(".md")) files[name] = git("show", `${commit}:frontend/site/${DIR}/${name}`);
  }
  return { files, source: JSON.parse(git("show", `${commit}:frontend/site/${DIR}/source.json`)) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base] = process.argv.slice(2);
  if (!base) {
    console.error("usage: node scripts/docs-sync-check.mjs <base-commit>");
    process.exit(2);
  }
  const old = filesAt(base);
  const now = filesOnDisk();
  const redirects = JSON.parse(readFileSync(join(SITE, "scripts", "doc-redirects.json"), "utf8"));
  const { failures, carried } = compare(book(old.files, old.source), book(now.files, now.source), redirects);
  if (carried.length) console.log(`${carried.length} link problem(s) the old book had too:\n${carried.map((p) => `  ${p}`).join("\n")}`);
  if (failures.length) {
    console.error(failures.join("\n\n"));
    process.exit(1);
  }
  console.log("every old page still has a page or a redirect, and the sync adds no broken link");
}
