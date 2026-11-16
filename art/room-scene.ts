import { drawCat, CAT_H } from "./cat.ts";
import { Cat, SIAMESE_WAYS, TABBY_WAYS, Stage } from "./cat-actions.ts";
import { Crab, drawCrab } from "./crab.ts";
import { hex, mix, Pixels, rng, type RGB } from "./core.ts";

export type RoomKind = "development" | "faq" | "lost" | "releases";
export const ROOM_W = 320, ROOM_H = 176;
const WALL = hex("#302629"), WOOD = hex("#765342"), EDGE = hex("#c18d64"), DARK = hex("#241c20");
const PAPER = hex("#ead8b7"), INK = hex("#99866e"), GREEN = hex("#778970");

function line(px: Pixels, x0: number, y0: number, x1: number, y1: number, c: RGB) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) px.set(x0 + (x1 - x0) * i / Math.max(1, n), y0 + (y1 - y0) * i / Math.max(1, n), c);
}

function ellipse(px: Pixels, cx: number, cy: number, rx: number, ry: number, c: RGB) {
  for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) px.set(cx + x, cy + y, c);
}

function book(px: Pixels, x: number, y: number, w: number, c: RGB) {
  px.rect(x, y, w, 7, c);
  px.rect(x + 2, y + 1, w - 4, 4, PAPER);
  px.rect(x + 3, y + 3, w - 6, 1, INK);
  px.rect(x, y + 6, w, 1, mix(c, DARK, 0.35));
}

function plant(px: Pixels, x: number, y: number) {
  const leaves: [number, number][] = [[-12,-19],[-6,-30],[2,-35],[12,-25],[16,-13],[-13,-9]];
  for (const [dx, dy] of leaves) {
    line(px, x + 2, y - 1, x + dx, y + dy, GREEN);
    ellipse(px, x + dx, y + dy, 5, 2, dx > 0 ? hex("#a7b48a") : GREEN);
    px.set(x + dx + 2, y + dy - 1, hex("#c2ca9d"));
  }
  px.rect(x - 7, y, 17, 14, hex("#ae6e50"));
  px.rect(x + 5, y, 5, 14, hex("#cb8b63"));
  px.rect(x - 9, y - 2, 21, 4, hex("#d09772"));
  px.rect(x - 5, y + 12, 13, 2, hex("#85503d"));
}

function lamp(px: Pixels, x: number, base: number) {
  for (let y = base - 51; y < base; y++) for (let xx = x - 40; xx < x + 42; xx++) {
    const glow = Math.max(0, 1 - Math.hypot((xx - x) / 42, (y - base + 25) / 38));
    if (glow > 0 && xx >= 0 && xx < px.w && y >= 0 && y < px.h) {
      const at = (y * px.w + xx) * 4;
      px.set(xx, y, mix([px.data[at], px.data[at + 1], px.data[at + 2]], hex("#a37348"), glow * 0.35));
    }
  }
  px.rect(x - 2, base - 42, 3, 41, hex("#a08057"));
  px.rect(x - 10, base - 2, 20, 3, hex("#b39667"));
  for (let y = 0; y < 20; y++) {
    const half = 8 + Math.floor(y / 2);
    px.rect(x - half, base - 55 + y, half * 2, 1, hex(y < 2 ? "#ead7b5" : "#ccac7e"));
    for (let k = -half + 3; k < half; k += 5) px.set(x + k, base - 55 + y, hex("#e4c89c"));
  }
  px.rect(x - 18, base - 35, 36, 2, hex("#f6d99b"));
}

function table(px: Pixels, y: number, left = 28, right = 292) {
  ellipse(px, (left + right) / 2, y + 25, (right - left) / 2 + 12, 6, DARK);
  px.rect(left + 8, y + 5, 7, 28, WOOD);
  px.rect(right - 15, y + 5, 7, 28, WOOD);
  px.rect(left, y, right - left, 7, WOOD);
  px.rect(left, y, right - left, 2, EDGE);
  px.rect(left + 5, y + 7, right - left - 10, 4, hex("#49352e"));
  for (let x = left + 5; x < right - 12; x += 25) px.rect(x, y + 4, 15, 1, hex("#8a6349"));
}

function wall(px: Pixels) {
  const random = rng(8);
  for (let y = 0; y < ROOM_H; y++) for (let x = 0; x < ROOM_W; x++) {
    const light = Math.max(0, 1 - Math.hypot((x - 242) / 235, (y - 50) / 200));
    px.set(x, y, mix(WALL, hex("#514039"), light * 0.24 + random() * 0.018));
  }
  px.rect(12, 143, 296, 2, hex("#4f3a33"));
  px.rect(12, 145, 296, 2, hex("#241b1c"));
  for (let x = 22; x < 310; x += 48) px.rect(x, 147, 2, 28, hex("#3e2e2b"));
}

function workbench(px: Pixels) {
  px.rect(43, 24, 232, 67, hex("#76583f"));
  px.rect(46, 27, 226, 61, hex("#88684b"));
  for (let y = 32; y < 87; y += 7) for (let x = 51; x < 269; x += 7) px.set(x, y, hex("#503f33"));
  for (let i = 0; i < 4; i++) {
    const x = 61 + i * 24;
    line(px, x, 42, x + 3, 78, hex("#b8996c"));
    px.rect(x - 5, 39, 14, 5 + i % 2 * 3, hex(i % 2 ? "#aab3ac" : "#c0b5a0"));
    px.rect(x + 1, 69, 3, 10, hex("#9e664a"));
  }
  px.rect(182, 33, 60, 40, hex("#d9c5a1"));
  for (let y = 40; y < 70; y += 6) px.rect(188, y, 47 - y % 4 * 4, 1, INK);
  px.rect(234, 29, 3, 8, hex("#b35f45"));
  table(px, 127, 25, 298);
  px.rect(46, 116, 76, 10, hex("#6b8992"));
  for (let x = 50; x < 120; x += 8) px.rect(x, 117, 1, 9, hex("#9cafaf"));
  px.rect(65, 117, 16, 7, hex("#d7d4b8"));
  px.rect(69, 119, 8, 3, hex("#6b8992"));
  for (let i = 0; i < 3; i++) {
    const x = 244 + i * 15;
    px.rect(x, 104, 10, 22, hex("#829693"));
    px.rect(x + 2, 106, 2, 17, hex("#c0c9b3"));
    px.rect(x - 1, 101, 12, 4, hex("#b39061"));
    px.rect(x + 4, 116, 5, 8, hex(i % 2 ? "#b38d58" : "#6e7c70"));
  }
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5;
    px.rect(213 + Math.cos(a) * 10, 115 + Math.sin(a) * 9, 4, 4, hex("#b39462"));
  }
  ellipse(px, 215, 117, 9, 8, hex("#b39462"));
  ellipse(px, 215, 117, 4, 3, DARK);
  line(px, 142, 123, 155, 117, hex("#bdb6a5"));
  px.rect(135, 122, 9, 3, hex("#a16a4b"));
}

function nook(px: Pixels) {
  px.rect(151, 16, 41, 32, WOOD);
  px.rect(154, 19, 35, 26, hex("#b9b7a0"));
  for (let i = 0; i < 35; i++) px.rect(154 + i, 34 + Math.sin(i / 11) * 3, 1, 11, hex(i < 15 ? "#687e76" : "#8c9a7c"));
  ellipse(px, 181, 26, 3, 3, hex("#f4d7a1"));
  lamp(px, 85, 124);
  table(px, 127, 48, 119);
  book(px, 53, 120, 27, hex("#778873"));
  book(px, 56, 113, 24, hex("#a37b5a"));
  ellipse(px, 182, 151, 68, 7, DARK);
  px.rect(149, 137, 6, 14, WOOD);
  px.rect(213, 137, 6, 14, WOOD);
  px.rect(141, 74, 86, 65, hex("#6b7d70"));
  px.rect(147, 66, 74, 64, hex("#809181"));
  px.rect(153, 62, 62, 65, hex("#8d9c88"));
  px.rect(152, 69, 3, 46, hex("#a2ac95"));
  px.rect(136, 105, 16, 35, hex("#718575"));
  px.rect(217, 105, 16, 35, hex("#65796c"));
  px.rect(136, 105, 16, 4, hex("#a3af96"));
  px.rect(217, 105, 16, 4, hex("#91a188"));
  px.rect(152, 115, 65, 19, hex("#9aa68e"));
  px.rect(152, 115, 65, 2, hex("#bdc4a6"));
  px.rect(194, 116, 19, 26, hex("#b48468"));
  for (let y = 118; y < 142; y += 5) px.rect(194, y, 19, 2, hex("#d0ac86"));
  for (let x = 195; x < 213; x += 3) px.rect(x, 142, 1, 4, hex("#cba37d"));
  plant(px, 273, 124);
  book(px, 246, 146, 39, hex("#8c6c7c"));
  book(px, 250, 139, 34, hex("#b68e5f"));
}

function lostRoom(px: Pixels) {
  lamp(px, 65, 126);
  table(px, 129, 36, 99);
  px.rect(151, 29, 73, 113, WOOD);
  px.rect(156, 34, 63, 107, hex("#211c1e"));
  px.rect(156, 34, 2, 107, EDGE);
  px.rect(151, 141, 75, 3, hex("#a67d54"));
  px.rect(208, 120, 63, 24, hex("#876143"));
  px.rect(205, 116, 69, 5, hex("#b58a60"));
  for (let x = 212; x < 270; x += 12) px.rect(x, 123, 1, 21, hex("#634832"));
  px.rect(233, 123, 13, 6, hex("#49362c"));
  ellipse(px, 156, 154, 66, 9, hex("#795a53"));
  for (let x = 97; x < 220; x += 4) px.rect(x, 154, 2, 1, hex("#bc9777"));
  book(px, 101, 140, 27, hex("#7b8e7c"));
  px.rect(113, 132, 10, 7, hex("#a87658"));
  px.rect(111, 130, 3, 11, hex("#cc9774"));
  line(px, 111, 136, 102, 132, GREEN);
  ellipse(px, 100, 131, 4, 2, GREEN);
  for (let i = 0; i < 4; i++) {
    const x = 237 + i * 10, y = 147 + i * 4;
    ellipse(px, x, y, 2, 1, hex("#927765"));
    px.set(x - 1, y - 3, hex("#927765"));
    px.set(x + 2, y - 3, hex("#927765"));
  }
}

function shippingDesk(px: Pixels) {
  lamp(px, 259, 126);
  table(px, 129, 26, 297);
  book(px, 37, 121, 60, hex("#77887c"));
  book(px, 42, 114, 52, hex("#ad805d"));
  px.rect(131, 82, 72, 46, hex("#ac7f52"));
  px.rect(133, 84, 68, 2, hex("#d5ab72"));
  px.rect(161, 83, 10, 45, hex("#dbbc8a"));
  px.rect(131, 102, 72, 1, hex("#835c3c"));
  px.rect(139, 108, 18, 13, PAPER);
  px.rect(142, 111, 12, 1, INK); px.rect(142, 115, 8, 1, INK);
  ellipse(px, 187, 113, 7, 7, hex("#d17b43"));
  px.rect(182, 113, 10, 2, hex("#f2cd86"));
  px.rect(184, 109, 6, 4, hex("#f2cd86"));
  px.rect(212, 121, 32, 6, PAPER);
  line(px, 212, 121, 228, 125, INK); line(px, 228, 125, 244, 121, INK);
  px.rect(60, 40, 64, 43, hex("#765440"));
  px.rect(63, 43, 58, 37, PAPER);
  px.rect(63, 43, 58, 8, hex("#b26b4d"));
  for (let y = 56; y < 76; y += 7) for (let x = 69; x < 118; x += 9) px.rect(x, y, 3, 2, INK);
  px.rect(106, 68, 9, 9, hex("#b26b4d"));
}

export function roomScene(kind: RoomKind) {
  const base = new Pixels(ROOM_W, ROOM_H), frame = new Pixels(ROOM_W, ROOM_H), stage = new Stage();
  wall(base);
  if (kind === "development") workbench(base);
  else if (kind === "faq") nook(base);
  else if (kind === "releases") shippingDesk(base);
  else lostRoom(base);
  const cat = kind === "development" || kind === "releases" ? null : new Cat(TABBY_WAYS, stage, rng(17), "sleep");
  const crab = kind === "development" ? new Crab(12) : null;
  const visitor = kind === "lost" ? new Cat(SIAMESE_WAYS, stage, rng(5), "sit") : null;
  return {
    w: ROOM_W, h: ROOM_H, stage,
    react(index: number, time: number) { (index === 0 ? cat : visitor)?.react(time); },
    asleep(index: number) { return (index === 0 ? cat : visitor)?.state === "sleep"; },
    render(t: number) {
      frame.data.set(base.data);
      if (cat) {
        const ground = kind === "lost" ? 116 : 115, x = kind === "lost" ? 219 : 162;
        ellipse(frame, x + 23, ground, 20, 2, DARK);
        drawCat(frame, cat.ways.coat, cat.pose(t), x, ground - CAT_H + 2);
      }
      if (visitor) {
        ellipse(frame, 164, 142, 15, 2, DARK);
        drawCat(frame, visitor.ways.coat, visitor.pose(t), 144, 142 - CAT_H + 2);
      }
      if (crab) {
        ellipse(frame, 176, 127, 15, 1, DARK);
        drawCrab(frame, crab.pose(t), 156, 109);
      }
      return frame;
    },
  };
}
