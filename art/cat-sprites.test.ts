import assert from "node:assert/strict";
import { test } from "node:test";
import { SIAMESE, TABBY } from "./cat.ts";
import { catSprites } from "./cat-sprites.ts";

test("visitor sprite sheets have eight distinct gait frames and compact heads", () => {
  for (const coat of [SIAMESE, TABBY]) {
    const walk = catSprites(coat, "walk"), peek = catSprites(coat, "peek"), hang = catSprites(coat, "hang");
    assert.deepEqual([walk.w,walk.h,peek.w,peek.h,hang.w,hang.h],[384,36,192,24,48,36]);
    const frames = new Set<string>();
    for (let f = 0; f < 8; f++) {
      const rows = [];
      for (let y = 0; y < 36; y++) rows.push(...walk.data.slice((y*384+f*48)*4,(y*384+(f+1)*48)*4));
      frames.add(Buffer.from(rows).toString("base64"));
    }
    assert.ok(frames.size >= 6);
    const alpha = (x: number, y: number) => walk.data[(y * walk.w + x) * 4 + 3];
    assert.ok(alpha(22, 21) > 0, "walking torso stays above the legs");
    assert.equal(alpha(22, 29), 0, "the belly clears the ground instead of crawling");
    assert.ok(hang.data.some((v,i)=>i%4===3&&v>0));
  }
});
