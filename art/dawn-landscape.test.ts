import assert from "node:assert/strict";
import { test } from "node:test";
import { dawnLayers } from "./dawn-landscape.ts";

test("desktop and phone layers retain an opaque sky, a rising sun and transparent terrain", () => {
  for (const [w,h] of [[1152,648],[576,960]]) {
    const layers=dawnLayers(w,h),again=dawnLayers(w,h);
    for(const name of ["sky","sun","terrain","grass"] as const) assert.deepEqual(layers[name].data,again[name].data);
    for(let i=3;i<layers.sky.data.length;i+=4) assert.equal(layers.sky.data[i],255);
    assert.equal(layers.terrain.data[3],0);
    assert.equal(layers.terrain.data.at(-1),255);
    const sun=(Math.round(h*(h>w?.20:.36))*w+Math.round(w*(h>w?.65:.075)))*4;
    assert.ok(layers.sun.data[sun]>235 && layers.sun.data[sun+1]>200);
    assert.equal(layers.sun.data[sun+3],255);
  }
});
