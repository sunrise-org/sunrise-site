import assert from "node:assert/strict";
import { test } from "node:test";
import { Crab, CRAB_ACTIONS, CRAB_REST } from "./crab.ts";

test("crab actions start and end at rest, keys forward in time", () => {
  for (const a of CRAB_ACTIONS) {
    assert.deepEqual(a.keys[0].pose, {}, a.name);
    assert.deepEqual(a.keys.at(-1)!.pose, {}, a.name);
    for (let i = 1; i < a.keys.length; i++) assert.ok(a.keys[i].at > a.keys[i - 1].at, `${a.name} key ${i}`);
  }
});

test("a scuttle comes back to where it started", () => {
  const crab = new Crab(5);
  assert.ok(crab.play("scuttle", 0));
  assert.ok(crab.pose(800).x < -1);
  assert.equal(crab.pose(5000).x, CRAB_REST.x);
});

test("the crab acts on its own and never repeats an action back to back", () => {
  const crab = new Crab(9);
  const seen: string[] = [];
  for (let t = 0; t < 120_000; t += 50) {
    crab.pose(t);
    if (crab.doing !== "rest" && crab.doing !== "blink" && crab.doing !== seen.at(-1)) seen.push(crab.doing);
  }
  assert.ok(seen.length > 5);
  for (let i = 1; i < seen.length; i++) assert.notEqual(seen[i], seen[i - 1]);
});
