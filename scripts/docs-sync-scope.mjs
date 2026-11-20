// Verifies a docs-sync candidate commit before anything privileged touches it:
//   node scripts/docs-sync-scope.mjs <git-dir> <base> <candidate> --bot <app-slug> <bot-user-id> [--message-file <file>]
//     [--summary <file>]
//   node scripts/docs-sync-scope.mjs message <sunrise-commit> <nightly-date> <app-slug> <bot-user-id>
//   node scripts/docs-sync-scope.mjs identity <app-slug> <bot-user-id>   (prints "<name>\t<email>" for git)
// The candidate must be one commit whose only parent is <base> (the trusted commit of main the run started from), with
// only the four headers git writes for a plain commit, made by the docs App's bot identity (botIdentity; never the deploy App's), and — with
// --message-file — exactly that message. Its change against <base> must stay inside the book's two folders:
// - the diff is git diff-tree's raw, NUL-delimited, rename-disabled output, so a move shows both of its sides and each
//   side is checked on its own; any git failure is an error, never "no change", and an empty change is an error too;
// - every path on either side starts with one of ROOTS exactly (case-sensitive), and every segment is plain ASCII
//   with no dot-files, no "." or "..", no trailing dot and no backslash or control character;
// - both sides of every entry are absent or a regular, non-executable blob (100644): symlinks (120000), gitlinks
//   (160000), executables and trees-as-entries fail;
// - in the candidate's tree, the folders hold only what the sync writes (pages, source.json, redirects.json, media), no two paths
//   there fold to the same name, redirects.json parses as the book's redirects, and every media blob the commit adds or changes passes inertMedia below: raster
//   images only. SVG is refused: a document format the site would serve from its own origin, so the sync keeps the
//   SVGs already reviewed into main and fails on a new or changed one (sync-modding-docs.mjs).
// --summary writes the candidate's own change list (markdown) for the PR body: what the commit changes, not what the
// book's source changed. sync-modding-docs.mjs uses inertMedia and safeRelative as it copies.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseBookRedirects } from "./book-redirects.mjs";

export const CONTENT_ROOT = "frontend/site/content/docs/modding/";
export const MEDIA_ROOT = "frontend/site/public/media/docs/modding/";
export const ROOTS = [CONTENT_ROOT, MEDIA_ROOT];
export const BOOK_REDIRECTS = `${CONTENT_ROOT}redirects.json`;
// The docs App's bot account, from the repository variables DOCS_SYNC_APP_SLUG and DOCS_SYNC_BOT_ID.
export function botIdentity(slug, id) {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/.test(slug ?? "")) throw new Error(`the App slug ${JSON.stringify(slug)} is not a GitHub App slug`);
  if (!/^[1-9]\d{0,11}$/.test(id ?? "")) throw new Error(`the bot user id ${JSON.stringify(id)} is not a number`);
  return { name: `${slug}[bot]`, email: `${id}+${slug}[bot]@users.noreply.github.com`, toString() {
    return `${this.name} <${this.email}>`;
  } };
}
const ZERO = /^0{40}$/;
const SHA = /^[0-9a-f]{40}$/;
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_-]+)*$/;

// A relative path whose every segment is a plain name: no "", ".", "..", dot-file, trailing dot, space, backslash,
// colon or control character, nothing non-ASCII. Returns the reason it isn't, or "".
export function safeRelative(path) {
  if (typeof path !== "string" || !path) return "empty path";
  if (path.length > 240) return "path longer than 240 characters";
  for (const segment of path.split("/")) if (!SEGMENT.test(segment)) return `unsafe path segment ${JSON.stringify(segment)}`;
  return "";
}

// Media the site may serve from its own origin: raster images whose bytes start with their format's signature. SVG
// is refused outright (a parser-free filter can't promise a passive document). Returns the reason it isn't, or "".
// A Map, not an object literal: an extension like "constructor" must not find an inherited property.
const RASTER = new Map([
  ["png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ["jpg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["gif", (b) => /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1"))],
  ["webp", (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP"],
]);

export function inertMedia(name, bytes) {
  const ext = /\.([a-z]+)$/.exec(name)?.[1];
  if (ext === "svg") return `${name}: the automated sync accepts no new or changed SVG; sync it by hand in a reviewed PR`;
  const signature = ext ? RASTER.get(ext) : undefined;
  if (!signature) return `${name}: only .png, .jpg, .jpeg, .gif and .webp media are copied`;
  return signature(bytes) ? "" : `${name}: its bytes are not a ${ext.toUpperCase()} image`;
}

// git diff-tree -r -z --raw --no-renames output: ":<old mode> <new mode> <old sha> <new sha> <status>\0<path>\0" per
// entry. Anything else (a rename or copy record, a truncated entry) is an error.
export function parseRawDiff(text) {
  const parts = text.split("\0");
  if (parts.at(-1) === "") parts.pop();
  if (parts.length % 2) throw new Error("diff-tree output ends inside an entry");
  const entries = [];
  for (let i = 0; i < parts.length; i += 2) {
    const m = /^:(\d{6}) (\d{6}) ([0-9a-f]{40}) ([0-9a-f]{40}) ([AMDT])$/.exec(parts[i]);
    if (!m) throw new Error(`unexpected diff-tree record ${JSON.stringify(parts[i])}`);
    entries.push({ oldMode: m[1], newMode: m[2], oldSha: m[3], newSha: m[4], status: m[5], path: parts[i + 1] });
  }
  return entries;
}

function inScope(path) {
  const root = ROOTS.find((r) => path.startsWith(r));
  if (!root) return `${JSON.stringify(path)} is outside ${ROOTS.join(" and ")}`;
  const rest = path.slice(root.length);
  const why = safeRelative(rest);
  if (why) return `${JSON.stringify(path)}: ${why}`;
  if (root === CONTENT_ROOT && !(rest.endsWith(".md") || rest === "source.json" || rest === "redirects.json"))
    return `${JSON.stringify(path)}: the book's folder holds only .md pages, source.json and redirects.json`;
  return "";
}

// The change itself: every side of every entry in scope, absent or a regular non-executable blob.
export function checkEntries(entries) {
  const problems = [];
  if (!entries.length) problems.push("the candidate changes nothing");
  for (const e of entries) {
    const why = inScope(e.path);
    if (why) problems.push(why);
    for (const [side, mode, sha] of [
      ["old", e.oldMode, e.oldSha],
      ["new", e.newMode, e.newSha],
    ]) {
      const absent = mode === "000000" && ZERO.test(sha);
      if (!absent && mode !== "100644") problems.push(`${JSON.stringify(e.path)}: ${side} side has mode ${mode}, not a regular file (100644)`);
    }
  }
  return problems;
}

// The candidate's tree inside the roots: git ls-tree -r -z --full-tree output, "<mode> <type> <sha>\t<path>\0".
export function parseLsTree(text) {
  return text
    .split("\0")
    .filter(Boolean)
    .map((record) => {
      const m = /^(\d{6}) (blob|tree|commit) ([0-9a-f]{40})\t(.+)$/s.exec(record);
      if (!m) throw new Error(`unexpected ls-tree record ${JSON.stringify(record)}`);
      return { mode: m[1], type: m[2], sha: m[3], path: m[4] };
    });
}

export function checkTree(entries) {
  const problems = [];
  const folded = new Map();
  for (const e of entries) {
    const why = inScope(e.path);
    if (why) problems.push(why);
    if (e.mode !== "100644" || e.type !== "blob") problems.push(`${JSON.stringify(e.path)}: mode ${e.mode} ${e.type}, not a regular file (100644)`);
    const key = e.path.normalize("NFC").toLowerCase();
    if (folded.has(key)) problems.push(`${JSON.stringify(e.path)} and ${JSON.stringify(folded.get(key))} collide on a case-insensitive file system`);
    else folded.set(key, e.path);
  }
  return problems;
}

// A raw commit object: exactly tree, one parent, author, committer; no signature, encoding or merge headers.
export function checkCommit(raw, { base, identity, message }) {
  const problems = [];
  const split = raw.indexOf("\n\n");
  if (split < 0) return ["the candidate commit has no message"];
  const headers = raw.slice(0, split).split("\n");
  const body = raw.slice(split + 2);
  const names = headers.map((h) => h.split(" ")[0]);
  if (names.join(" ") !== "tree parent author committer") problems.push(`the candidate's headers are "${names.join(" ")}", not "tree parent author committer"`);
  const parent = headers.find((h) => h.startsWith("parent "))?.slice(7);
  if (parent !== base) problems.push(`the candidate's parent is ${parent}, not the trusted base ${base}`);
  for (const who of ["author", "committer"]) {
    const line = headers.find((h) => h.startsWith(`${who} `)) ?? "";
    if (!line.startsWith(`${who} ${String(identity)} `)) problems.push(`the candidate's ${who} is not ${identity}`);
  }
  if (message !== undefined && body !== message) problems.push("the candidate's message is not the one the plan wrote");
  return problems;
}

// The one commit message a candidate may carry; both jobs build it from the plan's outputs, validated here.
export function commitMessage(target, nightly, identity) {
  if (!SHA.test(target ?? "")) throw new Error(`the Sunrise commit ${JSON.stringify(target)} is not a full commit id`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nightly ?? "")) throw new Error(`the Nightly date ${JSON.stringify(nightly)} is not YYYY-MM-DD`);
  return (
    `docs: modding book at ${target.slice(0, 7)} (Nightly ${nightly})\n\n` +
    `Synced from sunrise-org/sunrise@${target} by the docs-sync workflow.\n\n` +
    `Signed-off-by: ${identity}\n`
  );
}

export function summary(entries) {
  const verb = { A: "added", M: "changed", D: "removed", T: "changed" };
  const lines = ["", "<details><summary>Files this commit changes (" + entries.length + ")</summary>", ""];
  for (const e of entries) lines.push(`- ${verb[e.status]} \`${e.path}\``);
  lines.push("", "</details>", "");
  return lines.join("\n");
}

// Git reads with no system or global config, so nothing a runner left behind (an alias, a hook path, a filter)
// changes what the checks see. execFileSync throws on any non-zero exit: a git error is never "no change".
function gitIn(dir) {
  const env = { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0" };
  return (args, encoding = "utf8") => execFileSync("git", ["-C", dir, "-c", "core.quotePath=false", ...args], { env, encoding, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"] });
}

export function verify(dir, base, candidate, { identity, message }) {
  if (!SHA.test(base) || !SHA.test(candidate)) throw new Error("base and candidate must be full 40-character commit ids");
  const git = gitIn(dir);
  if (git(["cat-file", "-t", base]).trim() !== "commit" || git(["cat-file", "-t", candidate]).trim() !== "commit")
    throw new Error("base and candidate must both be commits");
  const problems = checkCommit(git(["cat-file", "commit", candidate]), { base, identity, message });
  const diff = parseRawDiff(git(["diff-tree", "-r", "-z", "--raw", "--no-renames", "--full-index", "--no-ext-diff", base, candidate]));
  problems.push(...checkEntries(diff));
  const tree = parseLsTree(git(["ls-tree", "-r", "-z", "--full-tree", candidate, "--", ...ROOTS]));
  problems.push(...checkTree(tree));
  if (!tree.some((e) => e.path === BOOK_REDIRECTS)) problems.push(`the candidate has no ${BOOK_REDIRECTS}; the sync always writes one`);
  // Media already in the trusted base was reviewed there; what the commit adds or changes must be inert.
  for (const e of diff) {
    if (e.path === BOOK_REDIRECTS && e.status !== "D" && e.newMode === "100644") {
      try {
        parseBookRedirects(git(["cat-file", "blob", e.newSha]), BOOK_REDIRECTS);
      } catch (error) {
        problems.push(error.message);
      }
    }
    if (!e.path.startsWith(MEDIA_ROOT) || e.status === "D" || e.newMode !== "100644") continue;
    const why = inertMedia(e.path, git(["cat-file", "blob", e.newSha], "buffer"));
    if (why) problems.push(why);
  }
  return { problems, diff };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === "message") {
    process.stdout.write(commitMessage(argv[1], argv[2], botIdentity(argv[3], argv[4])));
    process.exit(0);
  }
  if (argv[0] === "identity") {
    const { name, email } = botIdentity(argv[1], argv[2]);
    process.stdout.write(`${name}\t${email}\n`);
    process.exit(0);
  }
  const flag = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const [dir, base, candidate] = argv;
  const bot = argv.indexOf("--bot");
  if (!dir || !base || !candidate || bot < 0) {
    console.error("usage: node scripts/docs-sync-scope.mjs <git-dir> <base> <candidate> --bot <app-slug> <bot-user-id> [--message-file file] [--summary file]");
    process.exit(2);
  }
  const identity = botIdentity(argv[bot + 1], argv[bot + 2]);
  const messageFile = flag("--message-file");
  const { problems, diff } = verify(dir, base, candidate, { identity, message: messageFile ? readFileSync(messageFile, "utf8") : undefined });
  if (problems.length) {
    for (const p of problems) console.error(`::error::${p}`);
    process.exit(1);
  }
  if (flag("--summary")) writeFileSync(flag("--summary"), summary(diff));
  console.log(`${candidate} changes ${diff.length} files, all inside ${ROOTS.join(" and ")}`);
}
