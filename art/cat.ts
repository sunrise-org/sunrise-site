// One pose of a cat, drawn in pixels from body parts with each cat's own markings; the poses live in cat-actions.ts.
import { BAYER4, clamp, hex, lerp, mix, Pixels, type RGB } from "./core.ts";

export type Pose = {
  breath: number;
  lean: number;
  crouch: number;
  headX: number;
  headY: number;
  tilt: number;
  turn: number;
  earNear: number;
  earFar: number;
  eyes: number;
  mouth: number;
  tongue: number;
  paw: number;
  tailCurl: number;
  tailSway: number;
  tailWrap: number;
  anger: number;
  walk: number;
};

export const SIT: Pose = {
  breath: 0, lean: 0, crouch: 0, headX: 0, headY: 0, tilt: 0, turn: 0, earNear: 0, earFar: 0,
  eyes: 1, mouth: 0, tongue: 0, paw: 0, tailCurl: 0.3, tailSway: 0, tailWrap: 0, anger: 0, walk: -1,
};

export type Coat = {
  name: string;
  base: RGB;
  shade: RGB;
  light: RGB;
  mark: RGB;
  markShade: RGB;
  cream: RGB;
  eye: RGB;
  nose: RGB;
  innerEar: RGB;
  outline: RGB;
  pattern: "points" | "stripes";
  tailWidth: number;
};

// Seal-point Siamese: cream body, dark points, blue eyes, a slim tail.
export const SIAMESE: Coat = {
  name: "siamese",
  base: hex("#ecdfc8"), shade: hex("#cdb89c"), light: hex("#fff6e4"),
  mark: hex("#4e3527"), markShade: hex("#36231a"), cream: hex("#f7efe0"),
  eye: hex("#5cb2ff"), nose: hex("#8e5850"), innerEar: hex("#7a4c44"), outline: hex("#2a1c1e"),
  pattern: "points", tailWidth: 1,
};

// Orange tabby: warm fur, darker stripes and rings, a cream chest, a thicker tail.
export const TABBY: Coat = {
  name: "tabby",
  base: hex("#e88f3e"), shade: hex("#bf6a2c"), light: hex("#ffd7a0"),
  mark: hex("#a9541d"), markShade: hex("#874114"), cream: hex("#f8dcae"),
  eye: hex("#c4d64e"), nose: hex("#e2928c"), innerEar: hex("#efa59a"), outline: hex("#3a2218"),
  pattern: "stripes", tailWidth: 1.35,
};

export const CAT_W = 48;
export const CAT_H = 36;
const GY = 33;

const R = { None: 0, Tail: 1, FarLeg: 2, Haunch: 3, Foot: 4, Chest: 5, NearLeg: 6, Head: 7, Ear: 8, Muzzle: 9, Paw: 10 } as const;

type Ellipse = { x: number; y: number; rx: number; ry: number };
type Seg = { ax: number; ay: number; bx: number; by: number; r: number };

const inEllipse = (e: Ellipse, x: number, y: number) => ((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 <= 1;

function segDist(s: Seg, x: number, y: number) {
  const dx = s.bx - s.ax, dy = s.by - s.ay;
  const t = clamp(((x - s.ax) * dx + (y - s.ay) * dy) / (dx * dx + dy * dy || 1));
  return { d: Math.hypot(x - (s.ax + dx * t), y - (s.ay + dy * t)), t };
}

function inTriangle(px: number, py: number, a: [number, number], b: [number, number], c: [number, number]) {
  const s = (p: [number, number], q: [number, number]) => (px - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (py - q[1]);
  const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

function bezier(p: number[][], t: number) {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
}

// Where every part sits for a pose: sitting at crouch 0, a loaf at crouch 1.
function layout(p: Pose, coat: Coat) {
  const c = p.crouch, b = p.breath * 0.45;
  const haunch: Ellipse = { x: lerp(18, 18, c), y: lerp(GY - 7, GY - 5, c), rx: lerp(8, 9.5, c), ry: lerp(7, 5.2, c) };
  const chest: Ellipse = { x: lerp(25, 26.5, c) + p.lean, y: lerp(GY - 12.5, GY - 5.2, c), rx: lerp(4.6, 6, c) + b, ry: lerp(7.2, 5, c) + b };
  const head = { x: lerp(28.5, 32, c) + p.headX + p.lean * 0.6, y: lerp(GY - 22, GY - 10.5, c) + p.headY, rx: 5.9, ry: 5.2 };
  const neck: Seg = { ax: chest.x, ay: chest.y - chest.ry * 0.5, bx: head.x - 1, by: head.y + 1.5, r: lerp(3.6, 3.2, c) };
  const legLen = lerp(1, 0.15, c);
  const farLeg: Seg = { ax: chest.x - 1.5, ay: chest.y + 2, bx: chest.x - 1, by: GY - 1 - (1 - legLen) * 2, r: 1.45 };
  const pawAt = { x: lerp(chest.x + 1.8, head.x + 3.2, p.paw), y: lerp(GY - 1, head.y + 3.2, p.paw) };
  const nearLeg: Seg = { ax: chest.x + 0.6, ay: chest.y + 1, bx: lerp(pawAt.x, chest.x + 3, c * (1 - p.paw)), by: lerp(pawAt.y, GY - 1, c * (1 - p.paw)), r: 1.6 };
  const foot: Ellipse = { x: lerp(22, 21, c), y: GY - 1.4, rx: lerp(3, 2.4, c), ry: 1.5 };
  let hindFar: Seg | null = null, hindNear: Seg | null = null;
  if (p.walk >= 0) {
    const bob = Math.cos(p.walk * 2) * 0.4;
    // A relaxed walk: a level back, the head carried just above the shoulders, short strides on sturdy legs.
    Object.assign(haunch, { x: 18, y: GY - 13 + bob, rx: 7.5, ry: 4.6 });
    Object.assign(chest, { x: 27, y: GY - 13 + bob, rx: 6, ry: 4.8 });
    Object.assign(head, { x: 33, y: GY - 18.5 + bob });
    Object.assign(neck, { ax: 29, ay: GY - 14.5 + bob, bx: 32, by: GY - 17 + bob, r: 3.3 });
    const leg = (x: number, phase: number, r: number): Seg => ({ ax: x, ay: GY - 11.5 + bob, bx: x - Math.cos(phase) * 3.6, by: GY - 1 - Math.max(0, Math.sin(phase)) * 2.2, r });
    Object.assign(farLeg, leg(26.5, p.walk + Math.PI, 1.45));
    Object.assign(nearLeg, leg(28.5, p.walk, 1.65));
    hindFar = leg(18.5, p.walk, 1.45);
    hindNear = leg(16, p.walk + Math.PI, 1.65);
  }
  const sway = p.tailSway, curl = p.tailCurl, wrap = p.tailWrap;
  // Walking, the tail is carried up in a loose S; sitting, it lies along the ground and curls.
  const tail = p.walk >= 0 ? [
    [haunch.x - haunch.rx * 0.8, haunch.y - 1],
    [haunch.x - haunch.rx - 4, haunch.y - 3],
    [haunch.x - haunch.rx - 4 + sway * 2, haunch.y - 10],
    [haunch.x - haunch.rx - 1 + sway * 3, haunch.y - 13],
  ] : [
    [haunch.x - haunch.rx * 0.75, GY - 2.5],
    [lerp(haunch.x - haunch.rx - 4, haunch.x + 2, wrap), lerp(GY - 0.5, GY + 0.6, wrap)],
    [lerp(3 + sway * 2, chest.x + 2, wrap), lerp(GY - 5 - curl * 7, GY + 0.4, wrap)],
    [lerp(4.5 + sway * 4.5, chest.x + 7, wrap), lerp(GY - 9 - curl * 6, GY - 1.2, wrap)],
  ];
  return { haunch, chest, head, neck, farLeg, nearLeg, hindFar, hindNear, foot, tail, tailR: [1.75 * coat.tailWidth, 1.05 * coat.tailWidth] };
}

// Rotates a point into the head's own frame, where the face is drawn upright.
function toHead(h: { x: number; y: number }, tilt: number, x: number, y: number) {
  const dx = x - h.x, dy = y - h.y, c = Math.cos(-tilt), s = Math.sin(-tilt);
  return [dx * c - dy * s, dx * s + dy * c];
}

function face(p: Pose) {
  const t = p.turn;
  return {
    muzzle: { x: lerp(3.7, 0, t), y: lerp(1.5, 1.9, t), rx: lerp(2.5, 2.7, t), ry: lerp(1.9, 1.6, t) },
    eyes: t < 0.45 ? [[lerp(1.9, 1.4, t), -0.7]] : [[-2.1, -0.6], [2.1, -0.6]],
    nose: [lerp(5.6, 0, t), lerp(0.8, 1.1, t)],
    ears: [
      { base: lerp(-0.42, -0.72, t) - p.earNear * 0.55 - p.anger * 0.35, len: 4.4 - p.earNear * 1.1 - p.anger },
      { base: lerp(0.5, 0.72, t) + p.earFar * 0.45 + p.anger * 0.35, len: 4.2 - p.earFar * 1 - p.anger },
    ],
  };
}

export function drawCat(out: Pixels, coat: Coat, p: Pose, ox: number, oy: number, flip = false) {
  const L = layout(p, coat), F = face(p);
  const label = new Uint8Array(CAT_W * CAT_H);
  const tailT = new Float32Array(CAT_W * CAT_H);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= CAT_W || y >= CAT_H ? R.None : label[y * CAT_W + x]);

  const tailPts = Array.from({ length: 24 }, (_, i) => bezier(L.tail, i / 23));
  for (let y = 0; y < CAT_H; y++) {
    for (let x = 0; x < CAT_W; x++) {
      const px = x + 0.5, py = y + 0.5;
      let r: number = R.None, tt = 0;
      for (let i = 0; i < tailPts.length - 1; i++) {
        const s = { ax: tailPts[i][0], ay: tailPts[i][1], bx: tailPts[i + 1][0], by: tailPts[i + 1][1], r: 0 };
        const k = (i + 0.5) / 23, rad = lerp(L.tailR[0], L.tailR[1], k);
        if (segDist(s, px, py).d <= rad) { r = R.Tail; tt = k; break; }
      }
      if (segDist(L.farLeg, px, py).d <= L.farLeg.r) r = R.FarLeg;
      if (L.hindFar && segDist(L.hindFar, px, py).d <= L.hindFar.r) r = R.FarLeg;
      if (inEllipse(L.haunch, px, py)) r = R.Haunch;
      if (p.walk < 0 && p.crouch < 0.7 && inEllipse(L.foot, px, py)) r = R.Foot;
      if (inEllipse(L.chest, px, py) || segDist(L.neck, px, py).d <= L.neck.r) r = R.Chest;
      if (p.paw < 0.05 && segDist(L.nearLeg, px, py).d <= L.nearLeg.r) r = R.NearLeg;
      if (L.hindNear && segDist(L.hindNear, px, py).d <= L.hindNear.r) r = R.NearLeg;
      const [hx, hy] = toHead(L.head, p.tilt, px, py);
      if ((hx / L.head.rx) ** 2 + (hy / L.head.ry) ** 2 <= 1) r = R.Head;
      for (const e of F.ears) {
        const a = e.base, bx = Math.sin(a) * 4.6, by = -Math.cos(a) * 4.1;
        const tip: [number, number] = [bx + Math.sin(a) * e.len, by - Math.cos(a) * e.len];
        const w = 2.1, l: [number, number] = [bx - Math.cos(a) * w, by - Math.sin(a) * w], q: [number, number] = [bx + Math.cos(a) * w, by + Math.sin(a) * w];
        if (inTriangle(hx, hy, l, q, tip)) r = R.Ear;
      }
      const m = F.muzzle;
      if (((hx - m.x) / m.rx) ** 2 + ((hy - m.y) / m.ry) ** 2 <= 1) r = R.Muzzle;
      if (p.paw >= 0.05 && segDist(L.nearLeg, px, py).d <= L.nearLeg.r) r = R.Paw;
      label[y * CAT_W + x] = r;
      tailT[y * CAT_W + x] = tt;
    }
  }

  const put = (x: number, y: number, c: RGB) => out.set(ox + (flip ? CAT_W - 1 - x : x), oy + y, c);
  const dither = (x: number, y: number, v: number) => v > BAYER4[(y & 3) * 4 + (x & 3)];

  for (let y = 0; y < CAT_H; y++) {
    for (let x = 0; x < CAT_W; x++) {
      const r = at(x, y);
      if (r === R.None) continue;
      const px = x + 0.5, py = y + 0.5;
      const [hx, hy] = toHead(L.head, p.tilt, px, py);
      let c = coat.base;
      let mark = 0;
      if (coat.pattern === "points") {
        if (r === R.Ear) mark = 1;
        else if (r === R.Tail) mark = clamp(0.15 + tailT[y * CAT_W + x] * 1.3);
        else if (r === R.FarLeg || r === R.NearLeg || r === R.Paw) mark = clamp((py - (GY - 9)) / 6);
        else if (r === R.Muzzle) mark = 0.9;
        else if (r === R.Head) mark = clamp(1.3 - Math.hypot((hx - F.muzzle.x * 0.75) * 0.9, hy - 0.9) / 3.4);
        else if (r === R.Foot) mark = 0.6;
      } else {
        if (r === R.Tail) mark = Math.sin(tailT[y * CAT_W + x] * Math.PI * 9) > 0.35 ? 1 : 0;
        else if (r === R.Haunch || r === R.Chest) mark = Math.sin(px * 1.05 + py * 0.32) > 0.62 && py < GY - 3 ? 1 : 0;
        else if (r === R.Head) mark = hy < -1.6 && Math.abs(Math.sin(hx * 1.6)) > 0.75 ? 1 : 0;
        else if (r === R.FarLeg || r === R.NearLeg) mark = p.walk >= 0 ? 0 : Math.sin(py * 1.7) > 0.7 ? 0.8 : 0;
        if (r === R.Muzzle || (r === R.Chest && px > L.chest.x + 1.2 && py > L.chest.y - 3)) c = coat.cream;
      }
      if (coat.pattern === "points") c = mark > 0.62 ? coat.mark : mark > 0.36 ? mix(c, coat.mark, 0.5) : c;
      else if (mark > 0 && dither(x, y, mark)) c = coat.mark;
      // Underside and far leg in shade; the top edge catches the window's light.
      const below = at(x, y + 2) === R.None || at(x, y + 1) === R.None;
      if (r === R.FarLeg) c = mix(c, coat.markShade, 0.35);
      else if (below && r !== R.Ear) c = mix(c, coat.markShade, 0.22);
      if (at(x, y - 1) === R.None && r !== R.Muzzle) c = mix(c, coat.light, 0.55);
      if (r === R.Ear && Math.abs(hx) < 3.6 && hy < -4.9 && hy > -7.2 && at(x, y - 1) !== R.None) c = coat.pattern === "points" ? coat.innerEar : mix(coat.innerEar, c, 0.3);
      put(x, y, c);
    }
  }

  // A part behind another gets a dark edge where they meet, so legs, paws and head read.
  const GROUP = [0, 1, 2, 3, 3, 3, 4, 5, 5, 5, 6];
  for (let y = 0; y < CAT_H; y++) {
    for (let x = 0; x < CAT_W; x++) {
      const r = at(x, y);
      if (r === R.None) continue;
      const g = GROUP[r];
      // While walking, legs grow out of the body without a seam at the hip or shoulder.
      const seamless = p.walk >= 0 && (r === R.Haunch || r === R.Chest);
      const front = !seamless && [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].some((n) => n !== R.None && GROUP[n] > g);
      if (front) put(x, y, mix(coat.outline, coat.shade, 0.35));
    }
  }

  // The outline, outside the silhouette only.
  for (let y = 0; y < CAT_H; y++) {
    for (let x = 0; x < CAT_W; x++) {
      if (at(x, y) !== R.None) continue;
      if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) put(x, y, coat.outline);
    }
  }

  // Eyes, nose and mouth, in the head's frame so they follow its tilt.
  const fromHead = (fx: number, fy: number) => {
    const c = Math.cos(p.tilt), s = Math.sin(p.tilt);
    return [Math.floor(L.head.x + fx * c - fy * s), Math.floor(L.head.y + fx * s + fy * c)];
  };
  for (const [ex, ey] of F.eyes) {
    const [x, y] = fromHead(ex, ey);
    if (p.eyes > 0.5) {
      put(x, y, coat.eye);
      put(x, y + 1, coat.eye);
      put(x + (p.turn < 0.45 ? 1 : 0), y, coat.outline);
      if (p.turn >= 0.45) put(x, y + 1, mix(coat.eye, coat.outline, 0.5));
    } else {
      put(x, y + 1, coat.outline);
      put(x + 1, y + 1, coat.outline);
    }
    if (p.anger > 0.4) {
      put(x, y - 2, coat.outline);
      put(x + (ex < 0 ? 1 : -1), y - 1, coat.outline);
    }
  }
  const [nx, ny] = fromHead(F.nose[0], F.nose[1]);
  put(nx, ny, coat.nose);
  if (p.anger > 0.5 && p.mouth > 0.3) {
    for (let y = 1; y <= 3; y++) for (let x = -2; x <= 2; x++) put(nx + x, ny + y, hex("#34191c"));
    put(nx - 1, ny + 1, coat.cream); put(nx + 1, ny + 1, coat.cream);
    put(nx - 1, ny + 3, coat.nose); put(nx, ny + 3, coat.nose); put(nx + 1, ny + 3, coat.nose);
  } else if (p.mouth > 0.15) {
    const open = Math.round(p.mouth * 3.2), side = p.turn < 0.45 ? -1 : 0;
    for (let i = 1; i <= open; i++) {
      put(nx + side, ny + i, hex("#3a1418"));
      put(nx + side - 1, ny + i, i === open ? hex("#e46a7a") : hex("#5a1e26"));
      if (p.turn >= 0.45) put(nx + 1, ny + i, hex("#3a1418"));
    }
  } else if (p.tongue > 0.5) {
    put(nx, ny + 2, hex("#e46a7a"));
  }
}
