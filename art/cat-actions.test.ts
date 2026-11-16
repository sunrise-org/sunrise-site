import assert from "node:assert/strict";
import { test } from "node:test";
import { SIT } from "./cat.ts";
import { ACTIONS, Cat, REST, SIAMESE_WAYS, Stage, TABBY_WAYS } from "./cat-actions.ts";
import { rng } from "./core.ts";

test("every action's keys run forward in time and start at zero", () => {
  for (const a of ACTIONS) {
    assert.equal(a.keys[0].at, 0, a.name);
    for (let i = 1; i < a.keys.length; i++) assert.ok(a.keys[i].at > a.keys[i - 1].at, `${a.name} key ${i}`);
  }
});

test("an action that changes state ends on that state's whole rest pose", () => {
  for (const a of ACTIONS.filter((x) => x.to)) {
    const last = a.keys[a.keys.length - 1].pose;
    assert.deepEqual(last, { ...SIT, ...REST[a.to!] }, a.name);
  }
});

test("only one cat plays a loud action at a time", () => {
  const stage = new Stage();
  const r = rng(3);
  const cats = [new Cat(SIAMESE_WAYS, stage, r), new Cat(TABBY_WAYS, stage, r)];
  for (let now = 0; now < 600_000; now += 50) {
    for (const c of cats) c.pose(now);
    const loud = cats.filter((c) => ACTIONS.some((a) => a.loud && a.name === c.doing));
    assert.ok(loud.length <= 1, `two loud actions at ${now} ms`);
  }
});

test("a paused stage holds the cats where they are", () => {
  const stage = new Stage();
  const cat = new Cat(TABBY_WAYS, stage, rng(9));
  stage.paused = true;
  for (let now = 0; now < 120_000; now += 100) cat.pose(now);
  assert.equal(cat.doing, "sit");
});

test("the cats don't repeat an action back to back", () => {
  const stage = new Stage();
  const cat = new Cat(SIAMESE_WAYS, stage, rng(5));
  const seen: string[] = [];
  for (let now = 0; now < 900_000; now += 50) {
    cat.pose(now);
    if (seen[seen.length - 1] !== cat.doing) seen.push(cat.doing);
  }
  const acts = seen.filter((s) => !["sit", "loaf", "sleep", "blink"].includes(s));
  for (let i = 1; i < acts.length; i++) assert.notEqual(acts[i], acts[i - 1]);
  assert.ok(acts.length > 20, `only ${acts.length} actions in fifteen minutes`);
});
