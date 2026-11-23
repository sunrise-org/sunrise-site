// Extracts Sunrise's generated modding-book bundle from the canonical Sunrise clone's
// `modding-book-generated` branch for a pinned target commit:
//   node scripts/docs-sync-generated.mjs <sunrise-checkout> <target-sha> --out <dir> [--ref <git-ref>]
//
// Why: `docs-sync.yml` runs on a Node-only CI runner (no Rust toolchain). Sunrise's `modding-book.yml`
// exports the generated chapters and SDK tables on `main` pushes and commits them to the orphan branch
// `modding-book-generated` alongside `source-commit` (the 40-char `main` SHA they were generated from).
// Because `docs-sync.yml` already clones `sunrise-org/sunrise` bloblessly, this script needs no extra
// token, API call, or zip tool: it walks `origin/modding-book-generated` (newest first) for a commit whose
// `source-commit` is an ancestor of `<target-sha>` with zero diff across all generator inputs, verifies
// every tree entry is an allowlisted regular blob (`100644`), and writes those files to `--out`.
// If no matching snapshot exists (for example, an older commit before the branch existed), it prints a
// notice and exits 0 without creating `--out` so the caller falls back cleanly without `--generated`.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_REF = "refs/remotes/origin/modding-book-generated";
export const SOURCE_COMMIT_FILE = "source-commit";
export const ALLOWED_FILES = new Set([
  "sdk-tables.json",
  "reference/api-reference.md",
  "reference/hook-notes.md",
  "reference/neoforge-counterparts.md",
]);
export const GENERATOR_INPUT_PATHS = [
  "docs/modding",
  "crates/sunrise-mod-vocab",
  "crates/sunrise-mod-api",
  "crates/sunrise-mod-api-gen",
  "crates/sunrise-stage",
  "xtask",
  "tools/modding_export_generated.py",
  "tools/modding_hook_notes.py",
  "tools/modding_sdk_tables.py",
  "tools/ci/nightly.py",
  "crates/sunrise-mod-package/src/sdk",
  "crates/sunrise-mod-surface",
  "crates/sunrise-mod-call",
];

const FULL_SHA = /^[0-9a-f]{40}$/;
const MAX_SNAPSHOTS = 100;

function git(checkout, args, { encoding = "utf8" } = {}) {
  return execFileSync("git", ["-C", checkout, ...args], {
    encoding,
    maxBuffer: 1 << 26,
    env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" },
  });
}

export function isGeneratorEquivalent(checkout, sourceSha, targetSha) {
  if (!FULL_SHA.test(sourceSha) || !FULL_SHA.test(targetSha)) return false;
  if (sourceSha === targetSha) return true;
  try {
    git(checkout, ["merge-base", "--is-ancestor", sourceSha, targetSha]);
  } catch {
    return false;
  }
  const diff = git(checkout, ["diff", "--name-only", sourceSha, targetSha, "--", ...GENERATOR_INPUT_PATHS]).trim();
  return diff === "";
}

export function listAllowlistedTree(checkout, rev) {
  const raw = git(checkout, ["ls-tree", "-r", "-z", rev]);
  const files = [];
  for (const entry of raw.split("\0")) {
    if (!entry) continue;
    const tab = entry.indexOf("\t");
    if (tab < 0) throw new Error(`malformed ls-tree entry in ${rev}: ${entry}`);
    const meta = entry.slice(0, tab);
    const name = entry.slice(tab + 1);
    const [mode, type] = meta.split(" ");
    if (mode !== "100644" || type !== "blob") {
      throw new Error(`refusing non-regular entry ${name} (${mode} ${type}) in ${rev}`);
    }
    if (name.includes("..") || name.startsWith("/") || name.includes("\\")) {
      throw new Error(`refusing unsafe path ${name} in ${rev}`);
    }
    if (name === SOURCE_COMMIT_FILE) continue;
    if (!ALLOWED_FILES.has(name)) {
      throw new Error(`refusing unexpected generated entry ${name} in ${rev}`);
    }
    files.push(name);
  }
  if (!files.length) throw new Error(`generated snapshot ${rev} contains no allowlisted files`);
  return files.sort();
}

export function exportMatchingSnapshot(checkout, targetSha, outDir, ref = DEFAULT_REF) {
  if (!FULL_SHA.test(targetSha)) throw new Error(`target must be a 40-char commit SHA: ${targetSha}`);
  try {
    git(checkout, ["rev-parse", "--verify", "--quiet", ref]);
  } catch {
    return null;
  }
  const revs = git(checkout, ["log", "-n", String(MAX_SNAPSHOTS), "--format=%H", ref])
    .split(/\r?\n/)
    .filter((r) => FULL_SHA.test(r));
  for (const rev of revs) {
    let sourceSha;
    try {
      sourceSha = git(checkout, ["show", `${rev}:${SOURCE_COMMIT_FILE}`]).trim();
    } catch {
      continue;
    }
    if (!isGeneratorEquivalent(checkout, sourceSha, targetSha)) continue;
    const files = listAllowlistedTree(checkout, rev);
    const absOut = resolve(outDir);
    rmSync(absOut, { recursive: true, force: true });
    mkdirSync(absOut, { recursive: true });
    for (const name of files) {
      const bytes = git(checkout, ["show", `${rev}:${name}`], { encoding: null });
      const dest = join(absOut, ...name.split("/"));
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, bytes);
    }
    return { rev, sourceSha, files };
  }
  return null;
}

function main() {
  const args = process.argv.slice(2);
  let outDir;
  let ref = DEFAULT_REF;
  const positional = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--out") {
      outDir = args[++i];
    } else if (args[i] === "--ref") {
      ref = args[++i];
    } else {
      positional.push(args[i]);
    }
  }
  const [checkout, target] = positional;
  if (!checkout || !target || !outDir || !FULL_SHA.test(target)) {
    console.error("usage: node scripts/docs-sync-generated.mjs <sunrise-checkout> <40-char-sha> --out <dir> [--ref <git-ref>]");
    process.exit(2);
  }
  const result = exportMatchingSnapshot(checkout, target, outDir, ref);
  if (!result) {
    console.error(`no matching generated snapshot on ${ref} for ${target.slice(0, 7)}; syncing without --generated`);
    return;
  }
  console.log(
    `exported ${result.files.length} generated file(s) from ${result.rev.slice(0, 7)} (source ${result.sourceSha.slice(0, 7)}): ${result.files.join(", ")}`,
  );
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  try {
    main();
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}
