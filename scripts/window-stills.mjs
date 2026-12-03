// Draw the scene's first frame for desktop and phones: `node --experimental-strip-types scripts/window-stills.mjs`.
import { writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { WindowScene } from "../art/window-scene.ts";
import { roomScene } from "../art/room-scene.ts";

import { SIAMESE, TABBY } from "../art/cat.ts";
import { catSprites } from "../art/cat-sprites.ts";

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};
function png(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

for (const [name, w, h] of [["desktop", 1280, 800], ["phone", 390, 900]]) {
  const scene = new WindowScene(w, h);
  const px = scene.render(0);
  writeFileSync(new URL(`../public/art/window-${name}.png`, import.meta.url), png(px.w, px.h, px.data));
  console.log(`public/art/window-${name}.png ${px.w}x${px.h}`);
}

for (const kind of ["development", "faq", "lost", "releases"]) {
  const px = roomScene(kind).render(0);
  writeFileSync(new URL(`../public/art/room-${kind}.png`, import.meta.url), png(px.w, px.h, px.data));
  console.log(`public/art/room-${kind}.png ${px.w}x${px.h}`);
}
for (const coat of [SIAMESE, TABBY]) for (const kind of ["walk", "peek", "hang"]) {
  const px = catSprites(coat, kind);
  writeFileSync(new URL(`../public/art/cat-${coat.name}-${kind}.png`, import.meta.url), png(px.w, px.h, px.data));
}
