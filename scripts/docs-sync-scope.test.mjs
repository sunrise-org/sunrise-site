import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { botIdentity, checkCommit, commitMessage, inertMedia, parseRawDiff, safeRelative, verify } from "./docs-sync-scope.mjs";

const PAGE = "frontend/site/content/docs/modding/start/quickstart.md";
const REDIRECTS = "frontend/site/content/docs/modding/redirects.json";
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10" role="img"><title id="t">A</title><path d="M0 0L10 10" fill="none"/></svg>\n';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
const BOT = botIdentity("sunny-docs-sync", "123456789");
const MESSAGE = commitMessage("520fc4882de3abb8ecd8b98293f4d7263bc88181", "2026-11-19", BOT);

const scratch = mkdtempSync(join(tmpdir(), "docs-sync-scope-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

// A repository with a base commit holding the site, the book and a file outside it; `change` edits the work tree
// (and index) for the candidate, which is committed as the bot unless `as` says otherwise.
let n = 0;
function repo(change, { as = String(BOT), message = MESSAGE } = {}) {
  const dir = join(scratch, `r${n++}`);
  mkdirSync(dir);
  const [, name, email] = /^(.*) <(.*)>$/.exec(as);
  const env = {
    ...process.env,
    GIT_CONFIG_NOSYSTEM: "1",
    GIT_CONFIG_GLOBAL: "/dev/null",
    GIT_AUTHOR_NAME: name,
    GIT_AUTHOR_EMAIL: email,
    GIT_COMMITTER_NAME: name,
    GIT_COMMITTER_EMAIL: email,
  };
  const git = (...args) => execFileSync("git", ["-C", dir, ...args], { env, encoding: "utf8" }).trim();
  const put = (path, data) => {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), data);
  };
  git("init", "-q", "-b", "main");
  put(PAGE, "# Quickstart\n");
  put("frontend/site/content/docs/modding/source.json", "{}\n");
  put(REDIRECTS, "{}\n");
  put("frontend/site/public/media/docs/modding/mod-kinds.svg", SVG);
  put("frontend/site/package.json", "{}\n");
  put(".github/workflows/ci.yml", "on: push\n");
  git("add", "-A");
  git("commit", "-q", "-m", "base");
  const base = git("rev-parse", "HEAD");
  // A change that stages its own index entries (a gitlink has no work-tree form) returns true.
  if (!change({ dir, git, put })) git("add", "-A");
  writeFileSync(join(scratch, "msg"), message);
  git("commit", "-q", "--allow-empty", "-F", join(scratch, "msg"));
  return { dir, base, candidate: git("rev-parse", "HEAD"), git };
}
const problems = (r, opts = { identity: BOT, message: MESSAGE }) => verify(r.dir, r.base, r.candidate, opts).problems;

test("a page edit and a new image inside the two folders pass, and the summary lists them", () => {
  const r = repo(({ put }) => {
    put(PAGE, "# Quickstart\n\nNew.\n");
    put("frontend/site/public/media/docs/modding/cover.png", PNG);
  });
  const { problems, diff } = verify(r.dir, r.base, r.candidate, { identity: BOT, message: MESSAGE });
  assert.deepEqual(problems, []);
  assert.deepEqual(diff.map((e) => `${e.status} ${e.path}`), [`M ${PAGE}`, "A frontend/site/public/media/docs/modding/cover.png"]);
});

test("the book's redirects.json may change, but only to plain addresses in canonical form, and may not go", () => {
  const good = repo(({ put }) => put(REDIRECTS, '{\n  "how-to/wasm-mods": "how-to/native-mods"\n}\n'));
  assert.deepEqual(problems(good), []);
  for (const text of ['{\n  "how-to/x 308\\n\\tredir /a": "start"\n}\n', '{"how-to/x": "start"}\n', "[]\n"]) {
    const bad = repo(({ put }) => put(REDIRECTS, text));
    assert.match(problems(bad).join("\n"), /redirects\.json/, text);
  }
  assert.match(problems(repo(({ git }) => git("rm", "-q", REDIRECTS))).join("\n"), /has no .*redirects\.json/);
});

test("a path outside the folders fails, even next to good ones", () => {
  const r = repo(({ put }) => {
    put(PAGE, "# changed\n");
    put(".github/workflows/ci.yml", "on: pull_request_target\n");
  });
  assert.match(problems(r).join("\n"), /\.github\/workflows\/ci\.yml" is outside/);
});

test("a move out of the folders fails on its source side, a move in fails on its origin", () => {
  const out = repo(({ git }) => git("mv", PAGE, "frontend/site/quickstart.md"));
  const text = problems(out).join("\n");
  assert.match(text, /"frontend\/site\/quickstart\.md" is outside/);
  const into = repo(({ git }) => git("mv", "frontend/site/package.json", "frontend/site/content/docs/modding/package.md"));
  assert.match(problems(into).join("\n"), /"frontend\/site\/package\.json" is outside/);
});

test("case tricks on the roots fail: the roots compare exactly", () => {
  for (const path of [
    "frontend/site/Content/docs/modding/x.md",
    "frontend/site/content/docs/Modding/x.md",
    "Frontend/site/public/media/docs/modding/x.png",
  ]) {
    const r = repo(({ put }) => put(path, path.endsWith(".png") ? PNG : "# x\n"));
    assert.match(problems(r).join("\n"), /is outside/, path);
  }
});

test("two names that fold together on a case-insensitive disk fail", () => {
  const r = repo(({ put }) => put("frontend/site/content/docs/modding/start/QuickStart.md", "# x\n"));
  assert.match(problems(r).join("\n"), /collide on a case-insensitive/);
});

test("a symlink fails, inside the folders or replacing a page", () => {
  const added = repo(({ dir }) => symlinkSync("../../../../../.github", join(dir, "frontend/site/content/docs/modding/up.md")));
  assert.match(problems(added).join("\n"), /new side has mode 120000/);
  const replaced = repo(({ dir }) => {
    rmSync(join(dir, PAGE));
    symlinkSync("/etc/passwd", join(dir, PAGE));
  });
  assert.match(problems(replaced).join("\n"), /new side has mode 120000/);
});

test("a gitlink and an executable fail", () => {
  const sub = repo(({ git }) => {
    git("update-index", "--add", "--cacheinfo", `160000,${git("rev-parse", "HEAD")},frontend/site/content/docs/modding/sub.md`);
    return true;
  });
  assert.match(problems(sub).join("\n"), /mode 160000/);
  const exe = repo(({ git }) => {
    git("update-index", "--chmod=+x", PAGE);
    return true;
  });
  assert.match(problems(exe).join("\n"), /new side has mode 100755/);
});

test("unsafe names fail: dot-files, dot segments, spaces, non-ASCII, other file kinds in the book folder", () => {
  for (const path of [
    "frontend/site/content/docs/modding/.gitattributes",
    "frontend/site/content/docs/modding/a b.md",
    "frontend/site/content/docs/modding/café.md",
    "frontend/site/content/docs/modding/page.html",
  ]) {
    const r = repo(({ put }) => put(path, "x\n"));
    assert.ok(problems(r).length, path);
  }
  assert.match(safeRelative("a/../b.md"), /unsafe/);
  assert.match(safeRelative("a/./b.md"), /unsafe/);
  assert.match(safeRelative("a//b.md"), /unsafe/);
  assert.match(safeRelative("a\\b.md"), /unsafe/);
  assert.match(safeRelative("b.md."), /unsafe/);
  assert.equal(safeRelative("how-to/01-world/block_tags.md"), "");
});

test("media that isn't inert fails: HTML in images, a PNG that isn't one", () => {
  for (const [name, data] of [
    ["frontend/site/public/media/docs/modding/x.html", "<script>alert(1)</script>"],
    ["frontend/site/public/media/docs/modding/x.png", "<svg onload=alert(1)>"],
    // Inherited Object properties as extensions: the allowlist checks its own entries only.
    ["frontend/site/public/media/docs/modding/x.constructor", "<svg onload=alert(1)>"],
    ["frontend/site/public/media/docs/modding/x.tostring", "<svg onload=alert(1)>"],
  ]) {
    const r = repo(({ put }) => put(name, data));
    assert.ok(problems(r).length, name);
  }
});

test("SVG is refused when the commit adds or changes one, however plain; an SVG already in the base may stay or go", () => {
  for (const data of [
    SVG,
    '<?xml-stylesheet href="https://x/a.css"?><svg xmlns="http://www.w3.org/2000/svg"/>',
    '<svg xmlns="http://www.w3.org/2000/svg" xmlns:h="http://www.w3.org/1999/xhtml"><h:script>alert(1)</h:script></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><a href="&#106;avascript:alert(1)"><text>x</text></a></svg>',
  ]) {
    const added = repo(({ put }) => put("frontend/site/public/media/docs/modding/new.svg", data));
    assert.match(problems(added).join("\n"), /accepts no new or changed SVG/);
  }
  const changed = repo(({ put }) => put("frontend/site/public/media/docs/modding/mod-kinds.svg", SVG.replace("A", "B")));
  assert.match(problems(changed).join("\n"), /accepts no new or changed SVG/);
  const kept = repo(({ put }) => put(PAGE, "# changed\n"));
  assert.deepEqual(problems(kept), []);
  const removed = repo(({ git }) => git("rm", "-q", "frontend/site/public/media/docs/modding/mod-kinds.svg"));
  assert.deepEqual(problems(removed), []);
});

test("the candidate commit itself: its parent, identity and message", () => {
  const stranger = repo(({ put }) => put(PAGE, "# x\n"), { as: "Someone <someone@example.com>" });
  assert.match(problems(stranger).join("\n"), /author is not/);
  const message = repo(({ put }) => put(PAGE, "# x\n"), { message: "docs: something else\n" });
  assert.match(problems(message).join("\n"), /message is not/);
  const two = repo(({ put, git }) => {
    put(PAGE, "# x\n");
    git("add", "-A");
    git("commit", "-q", "-m", "in between");
    put(PAGE, "# y\n");
  });
  assert.match(problems(two).join("\n"), /parent is .*not the trusted base/);
  assert.match(checkCommit(`tree t\nparent p\nauthor ${BOT} 1 +0000\ncommitter ${BOT} 1 +0000\ngpgsig x\n\nm`, { base: "p", identity: BOT }).join(), /headers/);
});

test("an empty change fails, and a git error throws instead of reading as no change", () => {
  const empty = repo(() => {});
  assert.match(problems(empty).join("\n"), /changes nothing/);
  const opts = { identity: BOT, message: MESSAGE };
  assert.throws(() => verify(empty.dir, empty.base, "f".repeat(40), opts));
  assert.throws(() => verify(join(scratch, "missing"), empty.base, empty.candidate, opts));
  assert.throws(() => verify(empty.dir, "HEAD", empty.candidate, opts), /full 40-character/);
});

test("the raw diff parser refuses rename records and truncated output", () => {
  const z = "0".repeat(40);
  assert.throws(() => parseRawDiff(`:100644 100644 ${z} ${z} R100\0a\0b\0`), /unexpected|ends inside/);
  assert.throws(() => parseRawDiff(`:100644 100644 ${z} ${z} M\0`), /ends inside/);
});

test("raster media must carry its format's signature", () => {
  assert.equal(inertMedia("a.png", PNG), "");
  assert.equal(inertMedia("a.jpg", Buffer.from([0xff, 0xd8, 0xff, 0xe0])), "");
  assert.equal(inertMedia("a.gif", Buffer.from("GIF89a....")), "");
  assert.notEqual(inertMedia("a.jpg", PNG), "");
  assert.notEqual(inertMedia("a.PNG", PNG), "");
  assert.notEqual(inertMedia("a.js", Buffer.from("alert(1)")), "");
  for (const ext of ["constructor", "tostring", "hasownproperty", "valueof"]) assert.match(inertMedia(`a.${ext}`, Buffer.from("<svg onload=alert(1)>")), /only \.png/, ext);
  assert.match(inertMedia("a.svg", Buffer.from(SVG)), /no new or changed SVG/);
});

test("the commit message is built only from a full commit id and a date", () => {
  assert.match(MESSAGE, /^docs: modding book at 520fc48 \(Nightly 2026-11-19\)\n\nSynced from sunrise-org\/sunrise@520fc48/);
  assert.match(MESSAGE, /\nSigned-off-by: sunny-docs-sync\[bot\] <123456789\+sunny-docs-sync\[bot\]@users\.noreply\.github\.com>\n$/);
  assert.throws(() => commitMessage("520fc48", "2026-11-19", BOT));
  assert.throws(() => commitMessage("520fc4882de3abb8ecd8b98293f4d7263bc88181", "2026-11-19\n\nSigned-off-by: x", BOT));
  assert.throws(() => botIdentity("sunny docs", "1"));
  assert.throws(() => botIdentity("sunny-docs-sync", "1 <x>"));
  assert.throws(() => botIdentity(undefined, undefined));
});
