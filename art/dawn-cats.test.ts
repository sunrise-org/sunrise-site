import assert from "node:assert/strict";
import { test } from "node:test";
import { dawnCats } from "./dawn-cats.ts";

test("the watching cats stay in a tiny transparent canvas and move between idle poses", () => {
  const render=dawnCats(),first=render(0);
  assert.deepEqual([first.w,first.h],[100,40]);
  assert.equal(first.data[3],0);
  const still=first.data.slice();
  let moved=false;
  for(let time=100;time<=45000;time+=100) {
    const next=render(time);
    if(next.data.some((value,i)=>value!==still[i])) moved=true;
  }
  assert.ok(moved);
});

test("the watching cats' tails keep moving within a few seconds", () => {
  const render = dawnCats(), first = render(0).data.slice();
  assert.ok(render(1500).data.some((value, i) => value !== first[i]));
});
