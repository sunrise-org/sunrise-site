import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { idFromName, modFiles, problem, RESERVED_IDS } from "./mod-template.ts";
import { crc32, zip } from "./zip.ts";

// The generated project is the tool's own: set SUNRISE_MOD_TOOL to a `cargo-sunrise-mod` built from the commit in
// content/mod-template/template.json (or newer with the same template). The native case fetches the pinned SDK;
// SUNRISE_MOD_BUILD pins another, with its Minecraft version in SUNRISE_MOD_GAME.
const TOOL = process.env.SUNRISE_MOD_TOOL;
const BUILD = process.env.SUNRISE_MOD_BUILD ?? "94256510f74e6843754e0a93fd9e4da7e45b1056";
const GAME = process.env.SUNRISE_MOD_GAME ?? "26.3";

// Every file under dir by path, with folders as null; `.sunrise/` (fetched later by the tool) left out.
function tree(dir: string, base = ""): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const name of readdirSync(join(dir, base)).sort()) {
    const path = base ? `${base}/${name}` : name;
    if (path === ".sunrise") continue;
    if (statSync(join(dir, path)).isDirectory()) {
      const inner = tree(dir, path);
      out[path] = null;
      Object.assign(out, inner);
    } else out[path] = readFileSync(join(dir, path), "utf8");
  }
  return out;
}

// Unpacks a zip with the system's unzip, which also checks its checksums and folder entries.
function extract(bytes: Uint8Array, scratch: string, into: string) {
  const file = join(scratch, "project.zip");
  writeFileSync(file, bytes);
  execFileSync("unzip", ["-q", file, "-d", into]);
}

const CASES = [
  { kind: "content", name: "Glow Stone Plus", args: [] },
  { kind: "native", name: "Hello's Mod {id} $& é", args: ["--template", "native", "--sunrise", BUILD] },
] as const;

for (const c of CASES) {
  test(`the ${c.kind} zip holds what cargo sunrise-mod new writes`, { skip: !TOOL && "set SUNRISE_MOD_TOOL" }, () => {
    const scratch = mkdtempSync(join(tmpdir(), "mod-generator-"));
    try {
      const id = idFromName(c.name);
      const made = join(scratch, "tool", id);
      execFileSync(TOOL!, ["sunrise-mod", "new", made, "--name", c.name, ...c.args], { stdio: "pipe" });
      const files = modFiles({ id, name: c.name, kind: c.kind, game: GAME, sunrise: BUILD });
      extract(zip(files.map((f) => ({ ...f, path: `${id}/${f.path}` }))), scratch, join(scratch, "zip"));
      assert.deepEqual(tree(join(scratch, "zip", id)), tree(made));
    } finally {
      rmSync(scratch, { recursive: true, force: true });
    }
  });
}

test("description, authors and licence land in the manifest and parse for the tool", { skip: !TOOL && "set SUNRISE_MOD_TOOL" }, () => {
  const scratch = mkdtempSync(join(tmpdir(), "mod-generator-"));
  try {
    const files = modFiles({ id: "fancy", name: "Fancy", kind: "content", description: 'A "quoted"\nthing \\ ok', authors: ["Ann", "Bo \"B\""], license: "MIT OR Apache-2.0" });
    extract(zip(files), scratch, join(scratch, "p"));
    const out = execFileSync(TOOL!, ["sunrise-mod", "check"], { cwd: join(scratch, "p"), stdio: "pipe", encoding: "utf8" });
    assert.match(out, /./);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
});

test("ids and names the tool would refuse are refused", () => {
  assert.equal(idFromName("  My Cool-Mod! "), "my_cool_mod");
  assert.equal(problem({ id: "", name: "x", kind: "content" }), "id");
  assert.equal(problem({ id: "Bad", name: "x", kind: "content" }), "id");
  assert.equal(problem({ id: "a".repeat(65), name: "x", kind: "content" }), "id");
  assert.equal(problem({ id: "ok_1", name: 'say "hi"', kind: "content" }), "name");
  assert.equal(problem({ id: "ok_1", name: "a\nb", kind: "content" }), "name");
  assert.equal(problem({ id: "ok_1", name: "x", kind: "native", game: GAME, sunrise: "nightly" }), "sunrise");
  assert.equal(problem({ id: "ok_1", name: "x", kind: "native", game: GAME, sunrise: BUILD }), null);
});

test("the manifest names the chosen SDK's Minecraft version", () => {
  const sunrise = "a".repeat(40);
  for (const game of ["26.4", "26.4.1"]) {
    const files = modFiles({ id: "ok_1", name: "x", kind: "native", game, sunrise });
    const manifest = files.find((f) => f.path === "sunrise-mod.toml")!.text!;
    assert.ok(manifest.endsWith(`\n[native]\ngame = "${game}"\nsunrise = "${sunrise}"\n`), manifest);
    assert.ok(files.every((f) => !f.text?.includes("26.3")));
  }
});

test("a native mod without a real Minecraft version is refused", () => {
  const native = { id: "ok_1", name: "x", kind: "native", sunrise: BUILD } as const;
  for (const game of [undefined, "", "26", "26.4-pre1", "26.4.1.2", "nightly", " 26.4"]) {
    assert.equal(problem({ ...native, game }), "sunrise", String(game));
    assert.throws(() => modFiles({ ...native, game }));
  }
  assert.equal(problem({ id: "ok_1", name: "x", kind: "content" }), null);
});

test("lone surrogates in any text are refused", () => {
  const base = { id: "ok_1", name: "x", kind: "content" } as const;
  assert.equal(problem({ ...base, name: "a\ud800" }), "name");
  assert.equal(problem({ ...base, description: "\udc00 b" }), "description");
  assert.equal(problem({ ...base, authors: ["Ann", "\ud83d"] }), "authors");
  assert.equal(problem({ ...base, license: "\ud800" }), "license");
  assert.equal(problem({ ...base, name: "ok \u{1f600}", description: "d", authors: ["A"], license: "MIT" }), null);
});

test("every page under /mods/ is a reserved id, and reserved ids are refused", () => {
  const pages = readdirSync(join(import.meta.dirname, "../src/pages/mods"))
    .filter((name) => !name.startsWith("[") && !name.startsWith("."))
    .map((name) => name.split(".")[0]);
  assert.ok(pages.includes("submit"), `the site's pages weren't found: ${pages}`);
  assert.deepEqual(pages.filter((p) => !RESERVED_IDS.includes(p)), []);
  for (const id of RESERVED_IDS.filter((r) => /^[a-z0-9_]+$/.test(r))) assert.equal(problem({ id, name: "x", kind: "content" }), "reserved");
});

test("crc32 matches the standard check value", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});
