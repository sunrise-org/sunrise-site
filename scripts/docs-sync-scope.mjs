// Verifies a docs-sync candidate commit before anything privileged touches it:
//   node scripts/docs-sync-scope.mjs <git-dir> <base> <candidate> [--message-file <file>] [--summary <file>]
//   node scripts/docs-sync-scope.mjs message <sunrise-commit> <nightly-date>   (prints the candidate's commit message)
// The candidate must be one commit whose only parent is <base> (the trusted commit of main the run started from), with
// only the four headers git writes for a plain commit, made by the sunrise-sunny[bot] identity, and — with
// --message-file — exactly that message. Its change against <base> must stay inside the book's two folders:
// - the diff is git diff-tree's raw, NUL-delimited, rename-disabled output, so a move shows both of its sides and each
//   side is checked on its own; any git failure is an error, never "no change", and an empty change is an error too;
// - every path on either side starts with one of ROOTS exactly (case-sensitive), and every segment is plain ASCII
//   with no dot-files, no "." or "..", no trailing dot and no backslash or control character;
// - both sides of every entry are absent or a regular, non-executable blob (100644): symlinks (120000), gitlinks
//   (160000), executables and trees-as-entries fail;
// - in the candidate's tree, the folders hold only what the sync writes (pages, source.json, inert media), no two
//   paths there fold to the same name, and every media blob passes inertMedia below.
// --summary writes the candidate's own change list (markdown) for the PR body: what the commit changes, not what the
// book's source changed. sync-modding-docs.mjs uses inertMedia and safeRelative as it copies.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const CONTENT_ROOT = "frontend/site/content/docs/modding/";
export const MEDIA_ROOT = "frontend/site/public/media/docs/modding/";
export const ROOTS = [CONTENT_ROOT, MEDIA_ROOT];
export const BOT = "sunrise-sunny[bot] <356764333+sunrise-sunny[bot]@users.noreply.github.com>";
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

// Media the site may serve from its own origin: raster images whose bytes start with their format's signature, and
// SVG built only from drawing elements, with no script, event handler, foreign content, style sheet, entity, external
// reference or URL other than a fragment. Returns the reason it isn't, or "".
const RASTER = {
  png: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  jpg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  jpeg: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  gif: (b) => /^GIF8[79]a$/.test(b.subarray(0, 6).toString("latin1")),
  webp: (b) => b.subarray(0, 4).toString("latin1") === "RIFF" && b.subarray(8, 12).toString("latin1") === "WEBP",
};
const SVG_ELEMENTS = new Set(
  "svg g defs title desc path rect circle ellipse line polyline polygon text tspan textPath marker linearGradient radialGradient stop clipPath mask pattern symbol use".split(
    " ",
  ),
);
const ATTRIBUTE = /\s+([A-Za-z_][\w.:-]*)\s*=\s*("[^"]*"|'[^']*')/y;
const TAG = /<(\/?)([A-Za-z][\w.:-]*)/y;

export function inertSvg(text) {
  if (/[\0]/.test(text)) return "NUL byte in SVG";
  let s = (text.startsWith("\uFEFF") ? text.slice(1) : text).replace(/^<\?xml[^?<>]*\?>/, "");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  if (/<!|<\?/.test(s)) return "SVG declares a doctype, entity, CDATA or processing instruction";
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d{1,7}|#x[0-9a-fA-F]{1,6});)/.test(s)) return "SVG uses an entity other than the five XML ones";
  let root = false;
  for (let i = s.indexOf("<"); i >= 0; i = s.indexOf("<", i)) {
    TAG.lastIndex = i;
    const tag = TAG.exec(s);
    if (!tag) return `stray "<" at ${i}`;
    const [, close, name] = tag;
    if (!SVG_ELEMENTS.has(name)) return `SVG element <${name}> is not allowed`;
    if (!root && (close || name !== "svg")) return "SVG does not start with <svg>";
    root = true;
    let j = TAG.lastIndex;
    if (!close) {
      for (;;) {
        ATTRIBUTE.lastIndex = j;
        const attr = ATTRIBUTE.exec(s);
        if (!attr) break;
        j = ATTRIBUTE.lastIndex;
        const [, key, quoted] = attr;
        const value = quoted.slice(1, -1);
        const lower = key.toLowerCase();
        if (lower.startsWith("on")) return `event handler ${key} on <${name}>`;
        if (lower === "style") return `style attribute on <${name}>`;
        if (lower === "href" || lower === "xlink:href" || lower === "src") {
          if (!/^#[\w.-]+$/.test(value)) return `${key}="${value}" on <${name}> is not a fragment`;
        }
        if (lower.startsWith("xmlns") && !["http://www.w3.org/2000/svg", "http://www.w3.org/1999/xlink"].includes(value))
          return `namespace ${value} on <${name}>`;
        if (/url\(\s*['"]?(?!#)/i.test(value)) return `${key} on <${name}> references a URL that is not a fragment`;
        if (/(?:java|vb)script:|data:/i.test([...value].filter((c) => c.charCodeAt(0) > 0x20).join(""))) return `${key} on <${name}> holds a script or data URL`;
      }
    }
    const end = /^\s*\/?>/.exec(s.slice(j));
    if (!end) return `malformed tag <${close}${name}>`;
    i = j + end[0].length;
  }
  if (!root) return "no <svg> element";
  return "";
}

export function inertMedia(name, bytes) {
  const ext = /\.([a-z]+)$/.exec(name)?.[1];
  if (ext === "svg") {
    const text = bytes.toString("utf8");
    if (!Buffer.from(text, "utf8").equals(bytes)) return `${name}: SVG is not valid UTF-8`;
    const why = inertSvg(text);
    return why ? `${name}: ${why}` : "";
  }
  if (!ext || !RASTER[ext]) return `${name}: only .png, .jpg, .jpeg, .gif, .webp and .svg media are copied`;
  return RASTER[ext](bytes) ? "" : `${name}: its bytes are not a ${ext.toUpperCase()} image`;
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
  if (root === CONTENT_ROOT && !(rest.endsWith(".md") || rest === "source.json"))
    return `${JSON.stringify(path)}: the book's folder holds only .md pages and source.json`;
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
export function checkCommit(raw, { base, identity = BOT, message } = {}) {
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
    if (!line.startsWith(`${who} ${identity} `)) problems.push(`the candidate's ${who} is not ${identity}`);
  }
  if (message !== undefined && body !== message) problems.push("the candidate's message is not the one the plan wrote");
  return problems;
}

// The one commit message a candidate may carry; both jobs build it from the plan's outputs, validated here.
export function commitMessage(target, nightly) {
  if (!SHA.test(target ?? "")) throw new Error(`the Sunrise commit ${JSON.stringify(target)} is not a full commit id`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nightly ?? "")) throw new Error(`the Nightly date ${JSON.stringify(nightly)} is not YYYY-MM-DD`);
  const [, name, email] = /^(.*) <(.*)>$/.exec(BOT);
  return (
    `docs: modding book at ${target.slice(0, 7)} (Nightly ${nightly})\n\n` +
    `Synced from sunrise-org/sunrise@${target} by the docs-sync workflow.\n\n` +
    `Signed-off-by: ${name} <${email}>\n`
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

export function verify(dir, base, candidate, { message } = {}) {
  if (!SHA.test(base) || !SHA.test(candidate)) throw new Error("base and candidate must be full 40-character commit ids");
  const git = gitIn(dir);
  if (git(["cat-file", "-t", base]).trim() !== "commit" || git(["cat-file", "-t", candidate]).trim() !== "commit")
    throw new Error("base and candidate must both be commits");
  const problems = checkCommit(git(["cat-file", "commit", candidate]), { base, message });
  const diff = parseRawDiff(git(["diff-tree", "-r", "-z", "--raw", "--no-renames", "--full-index", "--no-ext-diff", base, candidate]));
  problems.push(...checkEntries(diff));
  const tree = parseLsTree(git(["ls-tree", "-r", "-z", "--full-tree", candidate, "--", ...ROOTS]));
  problems.push(...checkTree(tree));
  for (const e of tree) {
    if (!e.path.startsWith(MEDIA_ROOT) || e.type !== "blob") continue;
    const why = inertMedia(e.path, git(["cat-file", "blob", e.sha], "buffer"));
    if (why) problems.push(why);
  }
  return { problems, diff };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const argv = process.argv.slice(2);
  if (argv[0] === "message") {
    process.stdout.write(commitMessage(argv[1], argv[2]));
    process.exit(0);
  }
  const flag = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const [dir, base, candidate] = argv;
  if (!dir || !base || !candidate) {
    console.error("usage: node scripts/docs-sync-scope.mjs <git-dir> <base> <candidate> [--message-file file] [--summary file]");
    process.exit(2);
  }
  const messageFile = flag("--message-file");
  const { problems, diff } = verify(dir, base, candidate, { message: messageFile ? readFileSync(messageFile, "utf8") : undefined });
  if (problems.length) {
    for (const p of problems) console.error(`::error::${p}`);
    process.exit(1);
  }
  if (flag("--summary")) writeFileSync(flag("--summary"), summary(diff));
  console.log(`${candidate} changes ${diff.length} files, all inside ${ROOTS.join(" and ")}`);
}
