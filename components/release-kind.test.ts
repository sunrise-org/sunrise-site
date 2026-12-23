import assert from "node:assert/strict";
import { test } from "node:test";
import { gameOf, kindOf, stableNumber } from "./release-kind.ts";
import { newestLauncher } from "./launcher-release.ts";

test("each of the game repository's tags gets its kind", () => {
  const kinds = Object.fromEntries(
    [
      "26.3-0.1.0",
      "26.3-0.10.2",
      "nightly",
      "nightly-2026-11-19",
      "launcher@1.1.2",
      "sdk-94256510f74e6843754e0a93fd9e4da7e45b1056",
      "mod-tool",
      "mixins-tool-e59da9094f0c-c4a46bf9564e",
      "verifier@1.0.0",
    ].map((tag) => [tag, kindOf(tag)]),
  );
  assert.deepEqual(kinds, {
    "26.3-0.1.0": "stable",
    "26.3-0.10.2": "stable",
    nightly: "nightly",
    "nightly-2026-11-19": "nightly",
    "launcher@1.1.2": "launcher",
    "sdk-94256510f74e6843754e0a93fd9e4da7e45b1056": "tools",
    "mod-tool": "tools",
    "mixins-tool-e59da9094f0c-c4a46bf9564e": "tools",
    "verifier@1.0.0": "tools",
  });
});

test("only the stable tag grammar is stable", () => {
  for (const tag of ["v26.3-0.1.0", "26.3-0.1", "26.3-0.1.0-rc1", "26.3-0.1.0+x", "26-0.1.0"]) assert.notEqual(kindOf(tag), "stable", tag);
  assert.equal(stableNumber("26.3-0.1.0"), "0.1.0");
  assert.equal(stableNumber("26.4.1-0.12.0"), "0.12.0");
  assert.equal(stableNumber("nightly"), null);
});

test("a game release's tag names its kind and Minecraft version, and an unversioned one is 26.3's", () => {
  const tags: [string, string, string][] = [
    ["26.4-0.1.0", "stable", "26.4"],
    ["26.4.1-0.1.0", "stable", "26.4.1"],
    ["nightly", "nightly", "26.3"],
    ["nightly-2026-11-19", "nightly", "26.3"],
    ["nightly-26.4", "nightly", "26.4"],
    ["nightly-26.4.1-2026-12-20", "nightly", "26.4.1"],
    ["dev-2026-12-02-814d486", "dev", "26.3"],
    ["dev-26.4-2026-12-20-1a2b3c4", "dev", "26.4"],
  ];
  for (const [tag, kind, game] of tags) assert.deepEqual([kindOf(tag), gameOf(tag)], [kind, game], tag);
  for (const tag of ["launcher@1.5.0", "mod-tool", "release-index"]) assert.equal(gameOf(tag), null, tag);
});

test("a tag of no known grammar has no kind", () => {
  const tags = ["release-index", "v1", "nightly-", "nightly-26", "nightly-26.4-1", "nightly-2026-11-20-9425651", "dev", "dev-26.4", "dev-2026-12-02", "dev-2026-12-02-814D486", "sdk-814d486"];
  for (const tag of tags) assert.equal(kindOf(tag), null, tag);
});

test("the launcher download never takes a stable game release, even one carrying launcher files", () => {
  const asset = (name: string) => ({ name, size: 1, browser_download_url: `https://example.com/${name}` });
  const release = (tag: string) => ({
    tag_name: tag,
    draft: false,
    published_at: "2026-11-20T20:00:00Z",
    html_url: `https://github.com/o/r/releases/tag/${tag}`,
    assets: [asset("sunrise-launcher-setup.exe"), asset("sunrise-launcher-linux-x86_64.AppImage")],
  });
  assert.equal(newestLauncher([release("26.3-0.1.0")]), null);
  assert.equal(newestLauncher([release("26.3-0.1.0"), release("launcher@1.1.2")])?.version, "1.1.2");
});
