import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { markdown } from "../components/docs-markdown.ts";
import { book } from "../components/modding-docs.ts";

const TABLES = ["assets", "routes", "hosts", "surface"];
const SUMMARY = "# Summary\n\n[Intro](introduction.md)\n\n# Reference\n\n- [API reference]()\n- [SDK](reference/sdk.md)\n- [Hook notes]()\n- [NeoForge counterparts]()\n";
const PLACEHOLDER = "This table is generated when the book is built with mdBook";

function fixture(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "sync-modding-docs-")));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const checkout = join(root, "game");
  const scripts = join(root, "site", "scripts");
  const out = join(root, "site", "content", "docs", "modding");
  const generated = join(root, "book-generated");
  const put = (file, text) => {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  };
  const git = (...args) => execFileSync("git", ["-C", checkout, ...args], { encoding: "utf8" }).trim();

  mkdirSync(scripts, { recursive: true });
  for (const name of ["sync-modding-docs.mjs", "book-redirects.mjs", "docs-sync-scope.mjs"])
    copyFileSync(join(import.meta.dirname, name), join(scripts, name));
  const src = join(checkout, "docs", "modding", "src");
  put(join(src, "SUMMARY.md"), SUMMARY);
  put(join(src, "introduction.md"), "# Intro\n\nSee [the notes](reference/hook-notes.md#entity-callbacks).\n");
  put(join(src, "reference", "sdk.md"), `# SDK\n\n${TABLES.map((name) => `{{#sdk-${name}}}`).join("\n\n")}\n`);
  put(join(checkout, "crates", "api", "tests", "hooks.rs"), "// ANCHOR: listener\n    fn listener() {}\n// ANCHOR_END: listener\n");
  git("init", "-q", "-b", "main");
  git("add", "--", "docs/modding/src/SUMMARY.md", "docs/modding/src/introduction.md", "docs/modding/src/reference/sdk.md", "crates/api/tests/hooks.rs");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", "Fixture book");
  const rev = git("rev-parse", "HEAD");
  return {
    generated,
    writeGenerated: (name, text) => put(join(generated, name), text),
    sync: (...args) => execFileSync(process.execPath, [join(scripts, "sync-modding-docs.mjs"), checkout, rev, ...args]),
    read: (name) => readFileSync(join(out, name), "utf8"),
    has: (name) => existsSync(join(out, name)),
  };
}

test("sync imports SDK tables and lists all generated reference chapters in the rendered book", (t) => {
  const f = fixture(t);
  f.writeGenerated("sdk-tables.json", JSON.stringify(Object.fromEntries(TABLES.map((name) => [
    `{{#sdk-${name}}}`,
    `| Kind | Value |\n| --- | --- |\n| ${name} | $& |\n`,
  ]))));
  f.writeGenerated("reference/api-reference.md", "# Mod API reference\n\nGenerated from Horizon.\n");
  f.writeGenerated(
    "reference/hook-notes.md",
    "# Hook notes\r\n\r\n## Entity callbacks\r\n\r\nHorizon keeps `Horizon` in code.\r\n\r\n```rust,ignore\r\n{{#include ../../../../crates/api/tests/hooks.rs:listener}}\r\n```\r\n",
  );
  f.writeGenerated("reference/neoforge-counterparts.md", "# NeoForge counterparts\n\nFrom Horizon.\n");
  f.sync("--generated", f.generated);

  const names = [
    "SUMMARY.md",
    "introduction.md",
    "reference/api-reference.md",
    "reference/sdk.md",
    "reference/hook-notes.md",
    "reference/neoforge-counterparts.md",
  ];
  const files = Object.fromEntries(names.map((name) => [name, f.read(name)]));
  const { groups, pages, problems } = book(files, JSON.parse(f.read("source.json")));
  assert.deepEqual(groups.flatMap((g) => g.pages), [
    "modding",
    "modding/reference/api-reference",
    "modding/reference/sdk",
    "modding/reference/hook-notes",
    "modding/reference/neoforge-counterparts",
  ]);
  assert.deepEqual(problems, []);
  assert.match(pages.get("modding").text, /\]\(\/docs\/modding\/reference\/hook-notes#entity-callbacks\)/);
  assert.equal(files["reference/api-reference.md"], "# Mod API reference\n\nGenerated from Sunrise.\n");
  assert.equal(
    files["reference/hook-notes.md"],
    "# Hook notes\n\n## Entity callbacks\n\nSunrise keeps `Horizon` in code.\n\n```rust,ignore\nfn listener() {}\n```\n",
  );
  assert.equal(files["reference/neoforge-counterparts.md"], "# NeoForge counterparts\n\nFrom Sunrise.\n");
  const sdk = files["reference/sdk.md"];
  assert.ok(!sdk.includes(PLACEHOLDER));
  for (const name of TABLES) assert.ok(sdk.includes(`| ${name} | $& |`));
  assert.equal([...markdown(sdk).matchAll(/<table>/g)].length, TABLES.length);
});

test("sync keeps the source-only copy by default and wires only supplied chapters", (t) => {
  const f = fixture(t);
  f.writeGenerated("reference/hook-notes.md", "# Hook notes\n");
  f.sync();
  assert.equal(f.read("SUMMARY.md"), SUMMARY);
  assert.equal(f.has("reference/hook-notes.md"), false);
  const sdk = f.read("reference/sdk.md");
  assert.equal(sdk.split(PLACEHOLDER).length - 1, TABLES.length);

  f.sync("--generated", f.generated);
  assert.equal(f.read("SUMMARY.md"), SUMMARY.replace("[Hook notes]()", "[Hook notes](reference/hook-notes.md)"));
  assert.equal(f.read("reference/hook-notes.md"), "# Hook notes\n");
  assert.equal(f.has("reference/neoforge-counterparts.md"), false);
  assert.equal(f.read("reference/sdk.md"), sdk);
});

test("sync refuses a missing, trailing-slash symlink, or ancestor-symlinked --generated directory", (t) => {
  const f = fixture(t);
  assert.throws(() => f.sync("--generated", f.generated), /is not a real directory/);
  f.writeGenerated("reference/hook-notes.md", "# Hook notes\n");
  const link = `${f.generated}-link`;
  symlinkSync(f.generated, link);
  assert.throws(() => f.sync("--generated", link), /is not a real directory/);
  assert.throws(() => f.sync("--generated", `${link}/`), /is not a real directory/);
  const ancestorLink = `${dirname(f.generated)}-ancestor-link`;
  symlinkSync(dirname(f.generated), ancestorLink);
  t.after(() => rmSync(ancestorLink, { force: true }));
  assert.throws(() => f.sync("--generated", join(ancestorLink, "book-generated")), /reaches through a symlink/);
});
