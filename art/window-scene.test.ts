import assert from "node:assert/strict";
import { test } from "node:test";
import { layoutFor, WindowScene } from "./window-scene.ts";

test("window dimensions depend on width rather than the hero's height", () => {
  for (const sizes of [[[1440, 900], [1475, 813], [1280, 800]], [[390, 844], [768, 1024]]]) {
    const layouts = sizes.map(([w, h]) => layoutFor(w, h));
    for (const L of layouts) {
      assert.equal(L.ww, layouts[0].ww);
      assert.equal(L.wh, layouts[0].wh);
      assert.equal(L.sill - L.wy, layouts[0].wh);
      if (L.phone) assert.equal(L.h - L.sill, 40);
      else assert.equal(L.wy, 36);
    }
  }
});

test("the room blends at its edges without fading the cats or sill", () => {
  for (const [w, h] of [[1280, 800], [390, 900]]) {
    const scene = new WindowScene(w, h), px = scene.render(0), L = scene.layout;
    const alpha = (x: number, y: number) => px.data[(Math.round(y) * px.w + Math.round(x)) * 4 + 3];
    assert.equal(alpha(L.wx + L.ww / 2, L.sill), 255);
    assert.equal(alpha(L.wx + L.ww / 2, L.sill - 12), 255);
    assert.equal(alpha(0, px.h - 1), 0);
    assert.equal(alpha(L.wx + L.ww / 2, px.h - 1), 0);
  }
});
