// Checks a synced modding book against the one it replaces, before a sync PR is opened:
//   node scripts/docs-sync-check.mjs <base-commit>
// <base-commit> is the sunny commit the sync started from; the new book is content/docs/modding on disk. It fails when
// - a page or a book redirect of the old book has neither a page nor a redirect now (it prints the lines to add), or
//   a player doc's link into the book (playerLinks) reaches no page, or
// - the new book has a link problem the old one didn't (components/modding-docs.ts's `problems`: a link to a page
//   the copy lacks, which would fall back to GitHub, or to an anchor its target lacks, which would be dropped).
// Problems the old book already had are reported, not failed, so one sync never blocks on an older one's gaps.
// The built site's redirects are checked by scripts/caddyfile.mjs (a redirect must not hide a page and must land on one).
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { book, siteIds } from "../components/modding-docs.ts";
import { mergeRedirects, parseBookRedirects, siteRedirects } from "./book-redirects.mjs";

const SITE = join(import.meta.dirname, "..");
const DIR = "content/docs/modding";

export function compare(before, after, redirects) {
  const failures = [];
  const missing = [...before.pages.keys()].filter((slug) => !after.pages.has(slug) && !(`/docs/${slug}` in redirects));
  if (missing.length)
    failures.push(
      `${missing.length} page(s) of the old book have no page and no redirect; the game's docs/modding/redirects.json needs:\n` +
        missing.map((slug) => `  "${slug.replace(/^modding\/?/, "")}": "",`).join("\n"),
    );
  const dropped = (before.redirects ?? []).filter(([from]) => !after.pages.has(from.slice("/docs/".length)) && !(from in redirects));
  if (dropped.length) failures.push(`${dropped.length} redirect(s) of the old book are gone with no page in their place:\n${dropped.map(([f, t]) => `  ${f} -> ${t}`).join("\n")}`);
  const links = playerLinks(after.players ?? {}, after, redirects);
  if (links.length) failures.push(`${links.length} player doc link(s) into the book lead nowhere:\n${links.map((p) => `  ${p}`).join("\n")}`);
  // A problem is keyed by its page's address, so one carried by a page that moved under a redirect is not new.
  const key = (b, p, follow) => {
    const at = p.indexOf(": ");
    const slug = [...b.pages.values()].find((page) => page.file === p.slice(0, at))?.slug;
    const to = slug && follow ? redirects[`/docs/${slug}`] : undefined;
    return `${to ? to.slice("/docs/".length) : (slug ?? p.slice(0, at))}${p.slice(at)}`;
  };
  const known = new Set(before.problems.map((p) => key(before, p, true)));
  const added = after.problems.filter((p) => !known.has(key(after, p, false)));
  if (added.length) failures.push(`${added.length} new link problem(s):\n${added.map((p) => `  ${p}`).join("\n")}`);
  return { failures, carried: after.problems.filter((p) => known.has(key(after, p, false))) };
}

// A player doc's /docs/modding link reaches a book page, directly or through one redirect, and that page's anchor.
export function playerLinks(files, after, redirects) {
  const problems = [];
  for (const [file, text] of Object.entries(files))
    for (const [, url] of text.matchAll(/\]\((\/docs\/modding(?:\/[^)\s#?]*)?(?:#[^)\s]*)?)\)/g)) {
      const [path, anchor] = url.split("#");
      const slug = path.slice("/docs/".length).replace(/\/$/, "");
      const through = after.pages.has(slug) ? slug : redirects[`/docs/${slug}`]?.slice("/docs/".length);
      const page = through === undefined ? undefined : after.pages.get(through);
      if (!page) problems.push(`${file}: ${url} names no page of the book${through === undefined ? "" : ` (its redirect goes to /docs/${through})`}`);
      else if (anchor && !siteIds(page.text).has(anchor)) problems.push(`${file}: ${url} names an anchor /docs/${through} doesn't have`);
    }
  return problems;
}

// Every redirect the site serves, by source: scripts/doc-redirects.json and the book's own, which must not clash.
export function allRedirects(bookRedirects) {
  const docs = Object.entries(JSON.parse(readFileSync(join(SITE, "scripts", "doc-redirects.json"), "utf8")));
  return Object.fromEntries(mergeRedirects({ "scripts/doc-redirects.json": docs, "the book's redirects.json": bookRedirects }));
}

// The player docs: every .md file directly in content/docs.
export function playerDocs() {
  const dir = join(SITE, "content", "docs");
  return Object.fromEntries(
    readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isFile() && e.name.endsWith(".md"))
      .map((e) => [`content/docs/${e.name}`, readFileSync(join(dir, e.name), "utf8")]),
  );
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
  const redirects = parseBookRedirects(readFileSync(join(SITE, DIR, "redirects.json"), "utf8"), `${DIR}/redirects.json`);
  return { files, source: JSON.parse(readFileSync(join(SITE, DIR, "source.json"), "utf8")), redirects: siteRedirects(redirects) };
}

function filesAt(commit) {
  const git = (...args) => execFileSync("git", ["-C", SITE, ...args], { encoding: "utf8", maxBuffer: 1 << 28 });
  const files = {};
  for (const path of git("ls-tree", "-r", "-z", "--name-only", commit, "--", DIR).split("\0").filter(Boolean)) {
    const name = path.slice(path.indexOf(`${DIR}/`) + DIR.length + 1);
    if (name.endsWith(".md")) files[name] = git("show", `${commit}:frontend/site/${DIR}/${name}`);
  }
  const redirects = parseBookRedirects(git("show", `${commit}:frontend/site/${DIR}/redirects.json`), `${DIR}/redirects.json at ${commit}`);
  return { files, source: JSON.parse(git("show", `${commit}:frontend/site/${DIR}/source.json`)), redirects: siteRedirects(redirects) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [base] = process.argv.slice(2);
  if (!base) {
    console.error("usage: node scripts/docs-sync-check.mjs <base-commit>");
    process.exit(2);
  }
  const old = filesAt(base);
  const now = filesOnDisk();
  const redirects = allRedirects(now.redirects);
  const before = { ...book(old.files, old.source), redirects: old.redirects };
  const after = { ...book(now.files, now.source), players: playerDocs() };
  const { failures, carried } = compare(before, after, redirects);
  if (carried.length) console.log(`${carried.length} link problem(s) the old book had too:\n${carried.map((p) => `  ${p}`).join("\n")}`);
  if (failures.length) {
    console.error(failures.join("\n\n"));
    process.exit(1);
  }
  console.log("every old page and redirect still has a page or a redirect, no player doc link breaks, and the sync adds no broken link");
}
