// Copies the modding book (docs/modding/src) of a game checkout into content/docs/modding, at one commit.
//   node scripts/sync-modding-docs.mjs <checkout> <commit> [owner/repo] [--generated <dir>] [--accept-svg <name>]...
// The site has no mdBook, so the copy differs from the source in these ways:
// - {{#include file:anchor}} lines are replaced by the code they name;
// - --generated supplies SDK table Markdown (sdk-tables.json) and the generated reference chapters at that commit;
//   without a generated table, its marker becomes a note that the book build makes it;
// - the book's images are copied to public/media/docs/modding: raster images byte for byte, and only if their bytes
//   match their type (scripts/docs-sync-scope.mjs). SVG is never copied: an SVG whose renamed text equals the copy
//   already in the site (reviewed into main) stays, and a new or changed one fails unless a person names it (--accept-svg);
// - prose says Sunrise where the book says Horizon, and playsunrise.net where it says playhorizon.dev (sunriseNaming
//   below). Code, file, crate and binary names stay;
// - docs/modding/redirects.json is checked against the pages and copied as redirects.json ({} when the book has none).
// Book sources, images and includes are regular blobs (100644 or 100755) of the pinned commit: a symlink, gitlink
// or tree where a file should be fails the sync, as does any name docs-sync-scope.mjs's safeRelative
// refuses, two images with the same name in different folders, or a destination folder reached through a symlink.
// components/modding-docs.ts turns the copies into pages.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { bookRedirectProblems, canonical, parseBookRedirects } from "./book-redirects.mjs";
import { inertMedia, safeRelative } from "./docs-sync-scope.mjs";

const args = process.argv.slice(2);
const generatedIndex = args.indexOf("--generated");
const generated = generatedIndex < 0 ? undefined : args.splice(generatedIndex, 2)[1];
const acceptSvg = new Set();
for (let i = args.indexOf("--accept-svg"); i >= 0; i = args.indexOf("--accept-svg")) acceptSvg.add(args.splice(i, 2)[1]);
const [checkout, rev, repo = "sunrise-org/sunrise"] = args;
if (
  !checkout || !rev || [...acceptSvg].some((n) => !n?.endsWith(".svg")) ||
  (generatedIndex >= 0 && (!generated || generated.startsWith("--") || args.includes("--generated")))
) {
  console.error("usage: node scripts/sync-modding-docs.mjs <checkout> <commit> [owner/repo] [--generated <dir>] [--accept-svg <name>.svg]...");
  process.exit(2);
}

const SRC = "docs/modding/src";
const REDIRECTS = "docs/modding/redirects.json";
const GAME = "https://github.com/sunrise-org/sunrise";
const OUT = join(import.meta.dirname, "..", "content", "docs", "modding");
const MEDIA = join(import.meta.dirname, "..", "public", "media", "docs", "modding");
const SITE = join(import.meta.dirname, "..");
const git = (args, encoding = "utf8") =>
  execFileSync("git", ["-C", checkout, ...args], {
    encoding,
    maxBuffer: 1 << 28,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" },
  });

const commit = git(["rev-parse", "--verify", `${rev}^{commit}`]).trim();
// Every regular blob of the commit by path, from one NUL-delimited listing; anything else fails when it is read.
const entries = new Map(
  git(["ls-tree", "-r", "-z", "--full-tree", commit])
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const [, mode, type, sha, path] = /^(\d{6}) (\w+) ([0-9a-f]{40})\t(.+)$/s.exec(record);
      return [path, { mode, type, sha }];
    }),
);
function blob(path) {
  const e = entries.get(path);
  if (!e) throw new Error(`${path} is not in ${commit}`);
  if (e.type !== "blob" || (e.mode !== "100644" && e.mode !== "100755")) throw new Error(`${path} is mode ${e.mode} ${e.type}, not a regular file`);
  return git(["cat-file", "blob", e.sha], "buffer");
}
const show = (path) => blob(path).toString("utf8").replace(/\r\n?/g, "\n");

// A destination under the site: no part of the way there, from the site's folder down, may be a symlink.
function destination(root, name) {
  const why = safeRelative(name);
  if (why) throw new Error(`${name}: ${why}`);
  const out = join(root, ...name.split("/"));
  const rel = relative(SITE, out);
  if (rel.startsWith("..") || rel.startsWith(sep)) throw new Error(`${out} is outside the site`);
  let at = SITE;
  for (const part of rel.split(sep)) {
    at = join(at, part);
    let stat;
    try {
      stat = lstatSync(at);
    } catch {
      break;
    }
    if (stat.isSymbolicLink()) throw new Error(`${at} is a symlink; the sync writes only under real folders`);
  }
  return out;
}

function include(from, target) {
  const [file, anchor] = target.split(":");
  const path = posix.normalize(posix.join(posix.dirname(from), file));
  if (path.startsWith("../") || path.startsWith("/") || path === "..") throw new Error(`${from}: the include ${file} leaves the repository`);
  const lines = show(path).split("\n");
  if (!anchor) return lines.join("\n").trimEnd();
  const start = lines.findIndex((l) => l.trim().endsWith(`ANCHOR: ${anchor}`));
  const end = lines.findIndex((l) => l.trim().endsWith(`ANCHOR_END: ${anchor}`));
  if (start < 0 || end < start) throw new Error(`${from}: no anchor ${anchor} in ${path}`);
  const body = lines.slice(start + 1, end).filter((l) => !/ANCHOR(_END)?: /.test(l));
  const indent = Math.min(...body.filter((l) => l.trim()).map((l) => l.match(/^ */)[0].length));
  return body.map((l) => l.slice(indent)).join("\n");
}

// Keep the indentation of the include line on every line it brings in: a block inside a list item stays in it.
const expandIncludes = (from, text) =>
  text.replace(/^([ \t]*)\{\{#(?:rustdoc_)?include ([^ }]+)\s*\}\}$/gm, (_, pad, target) =>
    include(from, target).split("\n").map((l) => (l ? pad + l : l)).join("\n"),
  );

// Prose "Horizon" becomes Sunrise; fenced code, inline code and link targets keep their real names.
function sunriseNaming(text) {
  let fence = "";
  return text
    .split("\n")
    .map((line) => {
      const mark = line.match(/^\s*(```|~~~)/)?.[1];
      if (mark && (!fence || fence === mark)) {
        fence = fence ? "" : mark;
        return line;
      }
      if (fence) return line;
      return line
        .split(/(`+[^`]*`+|\]\([^)\s]*\))/)
        .map((part, i) =>
          i % 2
            ? part.startsWith("`")
              ? part
              : part.replace(/#[\w-]*horizon[\w-]*\)$/, (a) => a.replace(/horizon/g, "sunrise")).replace("//playhorizon.dev", "//playsunrise.net")
            : part.replace(/\bHorizon\b/g, "Sunrise").replace(/\bplayhorizon\.dev\b/g, "playsunrise.net"),
        )
        .join("");
    })
    .join("\n");
}

const generatedRoot = generated === undefined ? undefined : resolve(generated);
if (generatedRoot !== undefined) {
  const root = lstatSync(generatedRoot, { throwIfNoEntry: false });
  if (!root || !root.isDirectory()) throw new Error(`${generated} is not a real directory`);
  if (realpathSync(generatedRoot) !== generatedRoot) throw new Error(`${generated} reaches through a symlink; --generated must be a real directory`);
}

function generatedFile(name) {
  if (!generatedRoot) return;
  let at = generatedRoot;
  const parts = name.split("/");
  for (const part of parts.slice(0, -1)) {
    at = join(at, part);
    const stat = lstatSync(at, { throwIfNoEntry: false });
    if (!stat) return;
    if (!stat.isDirectory()) throw new Error(`${at} is not a real directory`);
  }
  const path = join(at, parts[parts.length - 1]);
  const file = lstatSync(path, { throwIfNoEntry: false });
  if (!file) return;
  if (!file.isFile()) throw new Error(`${path} is not a regular file`);
  return readFileSync(path, "utf8").replace(/\r\n?/g, "\n");
}

const sdkTables = new Map();
const sdkJson = generatedFile("sdk-tables.json");
if (sdkJson !== undefined) {
  const tables = JSON.parse(sdkJson);
  if (!tables || typeof tables !== "object" || Array.isArray(tables)) throw new Error("sdk-tables.json must be an object of Markdown tables");
  for (const name of ["assets", "routes", "hosts", "surface"]) {
    const key = `sdk-${name}`;
    const marker = `{{#${key}}}`;
    const supplied = [marker, key, name].find((k) => Object.hasOwn(tables, k));
    if (!supplied) continue;
    const table = tables[supplied];
    if (typeof table !== "string" || !table.trim()) throw new Error(`sdk-tables.json: ${supplied} must be nonempty Markdown`);
    sdkTables.set(marker, table.replace(/\r\n?/g, "\n").trimEnd());
  }
}
const sdkPlaceholder = `This table is generated when the book is built with mdBook from [\`docs/modding\`](${GAME}/tree/main/docs/modding), so this copy doesn't show it.`;

// Checked before deleting, so a symlinked folder never sends the delete elsewhere.
for (const root of [OUT, MEDIA]) destination(root, "x");
const tree = [...entries.keys()].filter((f) => f.startsWith(`${SRC}/`));
for (const path of tree) {
  const why = safeRelative(path.slice(SRC.length + 1));
  if (why) throw new Error(`${path}: ${why}`);
  const { mode, type } = entries.get(path);
  if (type !== "blob" || (mode !== "100644" && mode !== "100755")) throw new Error(`${path} is mode ${mode} ${type}, not a regular file`);
}
const pages = new Map();
for (const path of tree.filter((f) => f.endsWith(".md"))) {
  const text = expandIncludes(path, show(path))
    .replace(/^\{\{#sdk-[a-z]+\}\}$/gm, (marker) => sdkTables.get(marker) ?? sdkPlaceholder);
  pages.set(path.slice(SRC.length + 1), sunriseNaming(text));
}
const generatedLinks = new Map();
for (const [title, name] of [
  ["API reference", "reference/api-reference.md"],
  ["Hook notes", "reference/hook-notes.md"],
  ["NeoForge counterparts", "reference/neoforge-counterparts.md"],
]) {
  const chapter = generatedFile(name);
  if (chapter === undefined) continue;
  // A generated chapter's includes name files of the pinned commit, relative to the chapter's place in the book.
  pages.set(name, sunriseNaming(expandIncludes(`${SRC}/${name}`, chapter)));
  generatedLinks.set(`- [${title}]()`, `- [${title}](${name})`);
}
const summary = pages.get("SUMMARY.md");
if (summary !== undefined && generatedLinks.size) {
  pages.set("SUMMARY.md", summary.replace(/^- \[[^\]\n]+\]\(\)$/gm, (draft) => generatedLinks.get(draft) ?? draft));
}
const pageWrites = [...pages].map(([name, text]) => [destination(OUT, name), text]);
const redirects = entries.has(REDIRECTS) ? parseBookRedirects(show(REDIRECTS), REDIRECTS) : {};
const wrong = bookRedirectProblems(redirects, [...pages.keys()]);
if (wrong.length) throw new Error(`${REDIRECTS} at ${commit.slice(0, 7)}:\n${wrong.join("\n")}`);
// The SVGs already in the site: the only SVG bytes a sync may write, unless a person names one with --accept-svg.
const reviewed = new Map();
if (existsSync(MEDIA))
  for (const name of readdirSync(MEDIA)) if (name.endsWith(".svg") && lstatSync(destination(MEDIA, name)).isFile()) reviewed.set(name, readFileSync(join(MEDIA, name)));
// The pages point at images/<name> only (components/modding-docs.ts), so the media folder is flat: two images with
// one name fail instead of one silently replacing the other. Raster bytes are copied as they are.
const images = tree.filter((f) => f.startsWith(`${SRC}/images/`));
const named = new Map();
const media = new Map();
for (const path of images) {
  const name = posix.basename(path);
  const key = name.toLowerCase();
  if (named.has(key)) throw new Error(`${path} and ${named.get(key)} would both be /media/docs/modding/${name}`);
  named.set(key, path);
  let bytes = blob(path);
  if (name.endsWith(".svg")) {
    bytes = Buffer.from(sunriseNaming(bytes.toString("utf8").replace(/\r\n?/g, "\n")), "utf8");
    if (!reviewed.get(name)?.equals(bytes) && !acceptSvg.delete(name))
      throw new Error(`${path} is new or changed; the automated sync copies no SVG, so review it and sync by hand with --accept-svg ${name}`);
  } else {
    const why = inertMedia(name, bytes);
    if (why) throw new Error(`${path}: ${why}`);
  }
  media.set(destination(MEDIA, name), bytes);
}
if (acceptSvg.size) throw new Error(`--accept-svg names ${[...acceptSvg].join(", ")}, which the book doesn't have as a new or changed SVG`);

// Nothing is deleted until everything above is read and checked, so a failed sync leaves the copy as it was.
rmSync(OUT, { recursive: true, force: true });
rmSync(MEDIA, { recursive: true, force: true });
for (const [out, text] of pageWrites) {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
}
for (const [out, bytes] of media) {
  mkdirSync(MEDIA, { recursive: true });
  writeFileSync(out, bytes);
}
mkdirSync(OUT, { recursive: true });
writeFileSync(destination(OUT, "redirects.json"), canonical(redirects));
writeFileSync(destination(OUT, "source.json"), `${JSON.stringify({ repo, commit, path: SRC }, null, 2)}\n`);
console.log(`${pages.size} pages, ${images.length} images and ${Object.keys(redirects).length} redirects from ${repo}@${commit.slice(0, 7)}`);
