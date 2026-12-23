import assert from "node:assert/strict";
import { test } from "node:test";
import { checked, ours } from "./docs-sync-pr.mjs";

const pr = (head, base = {}) => ({
  number: 1,
  state: "open",
  head: { ref: "docs/sync-modding-book", repo: { full_name: "sunrise-org/sunrise-site" }, ...head },
  base: { ref: "main", repo: { full_name: "sunrise-org/sunrise-site" }, ...base },
});

test("only sunrise-site's own docs/sync-modding-book into its main counts", () => {
  assert.equal(ours([pr()]).length, 1);
  assert.equal(ours([pr({ repo: { full_name: "someone/sunrise-site" } })]).length, 0, "a fork's branch of the same name");
  assert.equal(ours([pr({ repo: null })]).length, 0, "a deleted fork");
  assert.equal(ours([pr({ ref: "docs/Sync-Modding-Book" })]).length, 0, "another case");
  assert.equal(ours([pr({}, { ref: "release" })]).length, 0, "another base");
  assert.equal(ours([{ ...pr(), state: "closed" }]).length, 0);
});

test("a created or updated PR counts only at the pushed commit and with a real number", () => {
  const sha = "a".repeat(40);
  const at = (head, extra = {}) => ({ ...pr({ sha: head }), ...extra });
  assert.equal(checked(at(sha), sha), "");
  assert.match(checked(at("b".repeat(40)), sha), /not the pushed/);
  for (const number of [0, -1, 1.5, "1", "1/../../x", null]) assert.match(checked(at(sha, { number }), sha), /not a positive integer/);
  assert.match(checked({ ...at(sha), base: { ref: "main", repo: { full_name: "x/y" } } }, sha), /is not sunrise-org/);
  assert.match(checked(undefined, sha), /is not/);
});
