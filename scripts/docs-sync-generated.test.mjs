import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { exportMatchingSnapshot } from "./docs-sync-generated.mjs";

function makeRepo(t) {
  const root = mkdtempSync(join(tmpdir(), "docs-sync-gen-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", ["-C", root, ...args], {
      encoding: "utf8",
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null" },
    }).trim();
  const put = (rel, text) => {
    const file = join(root, rel);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const commit = (msg) => {
    git("add", "-A");
    git("-c", "user.name=T", "-c", "user.email=t@e", "-c", "commit.gpgsign=false", "commit", "-qm", msg);
    return git("rev-parse", "HEAD");
  };
  git("init", "-q", "-b", "main");
  return { root, git, put, commit };
}

test("exportMatchingSnapshot requires an exact source-commit match and leaves outDir absent on miss", (t) => {
  const { root, git, put, commit } = makeRepo(t);
  put("docs/modding/src/introduction.md", "# Intro\n");
  const base = commit("base");

  put("README.md", "# Sunrise 2\n");
  const later = commit("later");

  // Publish an orphan snapshot for `base`.
  git("checkout", "--orphan", "modding-book-generated");
  git("rm", "-rf", "-q", ".");
  put("source-commit", `${base}\n`);
  put("sdk-tables.json", '{"sdk-assets":"| a |\\n| --- |\\n| b |\\n"}\n');
  put("reference/api-reference.md", "# Mod API reference\n");
  put("reference/hook-notes.md", "# Hook notes\n");
  const snap = commit("snapshot for base");
  git("update-ref", "refs/remotes/origin/modding-book-generated", snap);

  const out = join(root, "out");
  const matched = exportMatchingSnapshot(root, base, out);
  assert.equal(matched?.sourceSha, base);
  assert.deepEqual(matched?.files, ["reference/api-reference.md", "reference/hook-notes.md", "sdk-tables.json"]);
  assert.equal(readFileSync(join(out, "reference", "api-reference.md"), "utf8"), "# Mod API reference\n");

  // A later commit without its own snapshot must not reuse `base`'s snapshot.
  const missedOut = join(root, "out-later");
  const missed = exportMatchingSnapshot(root, later, missedOut);
  assert.equal(missed, null);
  assert.equal(existsSync(missedOut), false);
});

test("exportMatchingSnapshot returns null when the generated branch does not exist and refuses an existing outDir", (t) => {
  const { root, put, commit } = makeRepo(t);
  put("docs/modding/src/introduction.md", "# Intro\n");
  const base = commit("base");

  assert.equal(exportMatchingSnapshot(root, base, join(root, "fresh-out")), null);
  assert.equal(existsSync(join(root, "fresh-out")), false);

  const existing = join(root, "existing-out");
  mkdirSync(existing, { recursive: true });
  writeFileSync(join(existing, "keep.txt"), "keep\n");
  assert.throws(() => exportMatchingSnapshot(root, base, existing), /output path already exists/);
  assert.equal(readFileSync(join(existing, "keep.txt"), "utf8"), "keep\n");
});

test("exportMatchingSnapshot refuses unexpected files and symlinks in the generated branch", (t) => {
  const { root, git, put, commit } = makeRepo(t);
  put("docs/modding/src/introduction.md", "# Intro\n");
  const base = commit("base");

  git("checkout", "--orphan", "modding-book-generated");
  git("rm", "-rf", "-q", ".");
  put("source-commit", `${base}\n`);
  put("sdk-tables.json", "{}\n");
  put("evil.sh", "echo nope\n");
  const badUnexpected = commit("unexpected");
  git("update-ref", "refs/remotes/origin/modding-book-generated", badUnexpected);
  assert.throws(() => exportMatchingSnapshot(root, base, join(root, "out1")), /unexpected generated entry/);

  git("rm", "-q", "evil.sh");
  symlinkSync("sdk-tables.json", join(root, "reference-link"));
  const badSymlink = commit("symlink");
  git("update-ref", "refs/remotes/origin/modding-book-generated", badSymlink);
  assert.throws(() => exportMatchingSnapshot(root, base, join(root, "out2")), /non-regular entry/);
});
