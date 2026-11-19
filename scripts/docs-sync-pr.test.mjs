import assert from "node:assert/strict";
import { test } from "node:test";
import { ours } from "./docs-sync-pr.mjs";

const pr = (head, base = {}) => ({
  number: 1,
  state: "open",
  head: { ref: "docs/sync-modding-book", repo: { full_name: "sunrise-org/sunny" }, ...head },
  base: { ref: "main", repo: { full_name: "sunrise-org/sunny" }, ...base },
});

test("only sunny's own docs/sync-modding-book into sunny's main counts", () => {
  assert.equal(ours([pr()]).length, 1);
  assert.equal(ours([pr({ repo: { full_name: "someone/sunny" } })]).length, 0, "a fork's branch of the same name");
  assert.equal(ours([pr({ repo: null })]).length, 0, "a deleted fork");
  assert.equal(ours([pr({ ref: "docs/Sync-Modding-Book" })]).length, 0, "another case");
  assert.equal(ours([pr({}, { ref: "release" })]).length, 0, "another base");
  assert.equal(ours([{ ...pr(), state: "closed" }]).length, 0);
});
