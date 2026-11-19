// Copies the modding book (docs/modding/src) of a game checkout into content/docs/modding, at one commit.
//   node scripts/sync-modding-docs.mjs <checkout> <commit> [owner/repo]
// The site has no mdBook, so the copy differs from the source in four ways:
// - {{#include file:anchor}} lines are replaced by the code they name;
// - the tables mdBook's sdk-tables preprocessor generates ({{#sdk-…}}) become a note that the book build makes them;
// - the book's images are copied to public/media/docs/modding: raster images byte for byte, and only if their bytes
//   match their type (scripts/docs-sync-scope.mjs). SVG is never copied: an SVG whose renamed text equals the copy
//   already in the site (reviewed into main) stays, and a new or changed one fails the sync, to be synced by hand;
// - prose says Sunrise where the book says Horizon, and playsunrise.net where it says playhorizon.dev (sunriseNaming
//   below). Code, file, crate and binary names stay;
// - EDITS: the few passages that are about the book's own fork and upstream's registry rather than about Sunrise.
// Everything it reads is a regular blob (100644 or 100755) of the pinned commit, pages, images and includes alike: a
// symlink, gitlink or tree where a file should be fails the sync, as does any name docs-sync-scope.mjs's safeRelative
// refuses, two images with the same name in different folders, or a destination folder reached through a symlink.
// components/modding-docs.ts turns the copies into pages.
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import { inertMedia, safeRelative } from "./docs-sync-scope.mjs";

const [checkout, rev, repo = "sunrise-org/sunrise"] = process.argv.slice(2);
if (!checkout || !rev) {
  console.error("usage: node scripts/sync-modding-docs.mjs <checkout> <commit> [owner/repo]");
  process.exit(2);
}

const SRC = "docs/modding/src";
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

// Each edit must match, so a book that changed under it fails the sync instead of shipping the old wording.
const FORK_NOTE = /^> \*\*This book documents the fork's mod API\.\*\*.*\n\n/m;
const EDITS = {
  "how-to/publish.md": [[FORK_NOTE, ""]],
};

// Sunrise's builds, SDK releases and tool come from its own repository (PREBUILT_REPO and the launcher's REPO there).
const GAME = "https://github.com/sunrise-org/sunrise";
const EVERYWHERE = [
  [/--git https:\/\/github\.com\/arismoko\/horizon cargo-horizon-mod/g, `--git ${GAME} cargo-horizon-mod`],
  [/https:\/\/github\.com\/arismoko\/horizon\/releases\/download\/sdk-/g, `${GAME}/releases/download/sdk-`],
  [/https:\/\/github\.com\/arismoko\/horizon\/blob\/main\/docs\//g, `${GAME}/blob/main/docs/`],
  [/\(https:\/\/github\.com\/arismoko\/horizon\)/g, `(${GAME})`],
  [/at your `horizon` commit on \[GitHub\]\(https:\/\/github\.com\/arismoko\/horizon\)/g, `at your \`horizon\` commit on [GitHub](${GAME})`],
  // The book's own published pages are these pages here.
  [/https:\/\/sunrise-org\.github\.io\/sunrise\/([\w/-]+)\.html/g, "https://playsunrise.net/docs/modding/$1"],
];

function edit(file, text) {
  for (const [from, to] of EVERYWHERE) text = text.replace(from, to);
  for (const [from, to] of EDITS[file] ?? []) {
    if (typeof from === "string" ? !text.includes(from) : !from.test(text)) throw new Error(`${file}: the edit for ${from} matches nothing`);
    text = text.replace(from, to);
  }
  return text;
}

// Checked before deleting, so a symlinked folder never sends the delete elsewhere.
for (const root of [OUT, MEDIA]) destination(root, "x");
// The SVGs already in the site, read before the media folder is cleared: the only SVG bytes a sync may write.
const reviewed = new Map();
if (existsSync(MEDIA))
  for (const name of readdirSync(MEDIA)) if (name.endsWith(".svg") && lstatSync(destination(MEDIA, name)).isFile()) reviewed.set(name, readFileSync(join(MEDIA, name)));
rmSync(OUT, { recursive: true, force: true });
rmSync(MEDIA, { recursive: true, force: true });
const tree = [...entries.keys()].filter((f) => f.startsWith(`${SRC}/`));
for (const path of tree) {
  const why = safeRelative(path.slice(SRC.length + 1));
  if (why) throw new Error(`${path}: ${why}`);
  const { mode, type } = entries.get(path);
  if (type !== "blob" || (mode !== "100644" && mode !== "100755")) throw new Error(`${path} is mode ${mode} ${type}, not a regular file`);
}
const files = tree.filter((f) => f.endsWith(".md"));
for (const path of files) {
  // Keep the indentation of the include line on every line it brings in: a block inside a list item stays in it.
  const text = show(path)
    .replace(/^([ \t]*)\{\{#(?:rustdoc_)?include ([^ }]+)\s*\}\}$/gm, (_, pad, target) =>
      include(path, target).split("\n").map((l) => (l ? pad + l : l)).join("\n"),
    )
    .replace(/^\{\{#(sdk-[a-z]+)\}\}$/gm, `This table is generated when the book is built with mdBook from [\`docs/modding\`](${GAME}/tree/main/docs/modding), so this copy doesn't show it.`);
  const out = destination(OUT, path.slice(SRC.length + 1));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, edit(path.slice(SRC.length + 1), sunriseNaming(text)));
}
// The pages point at images/<name> only (components/modding-docs.ts), so the media folder is flat: two images with
// one name fail instead of one silently replacing the other. Raster bytes are copied as they are.
const images = tree.filter((f) => f.startsWith(`${SRC}/images/`));
const named = new Map();
for (const path of images) {
  const name = posix.basename(path);
  const key = name.toLowerCase();
  if (named.has(key)) throw new Error(`${path} and ${named.get(key)} would both be /media/docs/modding/${name}`);
  named.set(key, path);
  let bytes = blob(path);
  if (name.endsWith(".svg")) {
    bytes = Buffer.from(sunriseNaming(bytes.toString("utf8").replace(/\r\n?/g, "\n")), "utf8");
    if (!reviewed.get(name)?.equals(bytes))
      throw new Error(`${path} is new or changed; the automated sync copies no SVG, so sync it by hand in a reviewed PR`);
  } else {
    const why = inertMedia(name, bytes);
    if (why) throw new Error(`${path}: ${why}`);
  }
  const out = destination(MEDIA, name);
  mkdirSync(MEDIA, { recursive: true });
  writeFileSync(out, bytes);
}
writeFileSync(destination(OUT, "source.json"), `${JSON.stringify({ repo, commit, path: SRC }, null, 2)}\n`);
console.log(`${files.length} pages and ${images.length} images from ${repo}@${commit.slice(0, 7)}`);
