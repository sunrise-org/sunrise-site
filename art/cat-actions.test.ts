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

test("waking a sleeping cat produces a grumpy look, then returns to sleep", () => {
  const cat = new Cat(TABBY_WAYS, new Stage(), rng(9), "sleep");
  cat.react(0);
  const waking = cat.pose(300);
  assert.ok(waking.crouch > 0.3, "wakes gradually instead of jumping straight to the angry pose");
  const angry = cat.pose(1200);
  assert.equal(angry.anger, 1);
  assert.equal(angry.turn, 1);
  assert.equal(angry.earNear, 1);
  assert.ok(angry.mouth > 0.8, "the hiss opens its mouth");
  assert.ok(angry.crouch < 0.2, "the cat lifts itself up to hiss");
  cat.pose(5000);
  assert.equal(cat.state, "sleep");
  assert.equal(cat.doing, "sleep");
  assert.equal(cat.pose(5000).anger, 0);
});

test("a click during another action starts from the visible pose", () => {
  const cat = new Cat(SIAMESE_WAYS, new Stage(), rng(9), "sit");
  cat.play("head tilt", 0);
  const before = cat.pose(900);
  cat.react(900);
  const after = cat.pose(900);
  for (const key of ["headX", "headY", "tilt", "crouch", "turn"] as const) assert.equal(after[key], before[key], key);
});

test("clicking an awake cat makes it meow, not hiss", () => {
  const cat = new Cat(SIAMESE_WAYS, new Stage(), rng(4), "sit");
  cat.react(0);
  const loud = cat.pose(500);
  assert.ok(loud.mouth > 0.8, "the meow opens its mouth wide");
  assert.equal(loud.anger, 0, "no angry brows for a meow");
  assert.equal(cat.doing, "meow");
  cat.pose(4000);
  assert.equal(cat.state, "sit");
});
