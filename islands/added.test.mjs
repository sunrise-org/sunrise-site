import assert from "node:assert/strict";
import { test } from "node:test";
import { islandsToStart } from "./added.ts";

const el = (localName, { inSlot = false, children = [] } = {}) => ({
  localName,
  closest: (sel) => (sel === "sunrise-slot" && (inSlot || localName === "sunrise-slot") ? {} : null),
  querySelectorAll: () => children,
});

test("an island re-placed inside a slot starts, with the islands under what was added", () => {
  const island = el("sunrise-island", { inSlot: true });
  assert.deepEqual(islandsToStart(island), [island]);
  const nested = el("sunrise-island", { inSlot: true });
  assert.deepEqual(islandsToStart(el("div", { inSlot: true, children: [nested] })), [nested]);
  assert.deepEqual(islandsToStart(el("sunrise-slot", { children: [nested] })), [nested]);
});

test("an island added anywhere else, by a script or an extension, is left alone", () => {
  assert.deepEqual(islandsToStart(el("sunrise-island")), []);
  assert.deepEqual(islandsToStart(el("div", { children: [el("sunrise-island")] })), []);
});
