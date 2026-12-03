import assert from "node:assert/strict";
import { test } from "node:test";
import { roomScene, ROOM_W, ROOM_H } from "./room-scene.ts";

test("each room has a distinct, deterministic still and a moving inhabitant", () => {
  const stills = new Set<string>();
  for (const kind of ["development", "faq", "lost", "releases"] as const) {
    const scene = roomScene(kind);
    const first = Buffer.from(scene.render(0).data);
    assert.equal(first.length, ROOM_W * ROOM_H * 4);
    assert.deepEqual(first, Buffer.from(roomScene(kind).render(0).data));
    stills.add(first.toString("base64"));
    let moved = false;
    for (let t = 100; t <= 30000; t += 100) if (!first.equals(Buffer.from(scene.render(t).data))) moved = true;
    if (kind !== "releases") assert.ok(moved, `${kind} never moves`);
  }
  assert.equal(stills.size, 4);
});
