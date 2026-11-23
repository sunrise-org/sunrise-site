import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { exportMatchingSnapshot, isGeneratorEquivalent } from "./docs-sync-generated.mjs";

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

test("isGeneratorEquivalent accepts unrelated later commits and rejects generator-input edits", (t) => {
  const { root, put, commit } = makeRepo(t);
  put("docs/modding/src/introduction.md", "# Intro\n");
  put("README.md", "# Sunrise\n");
  const base = commit("base");

  put("README.md", "# Sunrise updated\n");
  const unrelated = commit("unrelated");

  put("crates/sunrise-mod-vocab/src/hooks/foo.rs", "// changed\n");
  const vocab = commit("vocab");

  assert.equal(isGeneratorEquivalent(root, base, base), true);
  assert.equal(isGeneratorEquivalent(root, base, unrelated), true);
  assert.equal(isGeneratorEquivalent(root, base, vocab), false);
  assert.equal(isGeneratorEquivalent(root, unrelated, base), false);
});

test("exportMatchingSnapshot picks the matching orphan-branch snapshot and falls back when none matches", (t) => {
  const { root, git, put, commit } = makeRepo(t);
  put("docs/modding/src/introduction.md", "# Intro\n");
  put("README.md", "# Sunrise\n");
  const base = commit("base");

  put("README.md", "# Sunrise 2\n");
  const unrelated = commit("unrelated");

  put("crates/sunrise-mod-vocab/src/hooks/bar.rs", "// edit\n");
  const vocab = commit("vocab");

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
  const matched = exportMatchingSnapshot(root, unrelated, out);
  assert.equal(matched?.sourceSha, base);
  assert.deepEqual(matched?.files, ["reference/api-reference.md", "reference/hook-notes.md", "sdk-tables.json"]);
  assert.equal(readFileSync(join(out, "reference", "api-reference.md"), "utf8"), "# Mod API reference\n");

  const missOut = join(root, "miss");
  const missed = exportMatchingSnapshot(root, vocab, missOut);
  assert.equal(missed, null);
  assert.equal(existsSync(missOut), false);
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
