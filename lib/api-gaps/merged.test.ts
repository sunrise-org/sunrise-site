import assert from "node:assert/strict";
import { test } from "node:test";
import { addMergedPage, mergedSearch, newestFirst, touchesModApi, type MergedAnswer, type MergedPull } from "./merged.ts";

const node = (number: number, paths: string[], mergedAt: string | null = "2026-11-17T03:48:13Z") => ({
  number,
  title: `PR ${number}`,
  mergedAt,
  author: { login: "J5Casey" },
  files: { nodes: paths.map((path) => ({ path })) },
});
const page = (nodes: MergedAnswer["search"]["nodes"]): MergedAnswer => ({ search: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } });

test("the search asks for one repo's merged pull requests since a time, to the second, without rollups", () => {
  assert.equal(mergedSearch("o/x", "2026-11-16T03:48:11.123Z"), "is:pr is:merged repo:o/x merged:>=2026-11-16T03:48:11Z -label:rollup");
});

test("mod API work is told by the files it touches", () => {
  assert.ok(touchesModApi(["crates/sunrise-client/src/a.rs", "crates/sunrise-mod-vocab/src/hooks/a.rs"]));
  assert.ok(touchesModApi(["crates/sunrise-mod-package/src/sdk/inputs.json"]));
  assert.ok(touchesModApi(["docs/modding/src/how-to/attachments.md"]));
  assert.ok(!touchesModApi(["launcher/src/glass_settings.rs", "crates/sunrise-client/src/mods.rs", "docs/launcher-commands.md"]));
  assert.ok(!touchesModApi([]));
});

test("pages add their merged mod API pull requests once each, by number", () => {
  const into = new Map<number, MergedPull>();
  addMergedPage(into, page([node(1, ["crates/sunrise-mod-vocab/src/a.rs"]), node(2, ["launcher/src/a.rs"]), node(3, ["docs/modding/src/a.md"], null), {}, null]));
  addMergedPage(into, page([node(1, ["crates/sunrise-mod-vocab/src/a.rs"]), node(4, ["docs/modding/src/b.md"], "2026-11-17T04:00:00Z")]));
  assert.deepEqual(
    newestFirst(into.values()).map((p) => [p.number, p.author]),
    [
      [4, "J5Casey"],
      [1, "J5Casey"],
    ],
  );
});
