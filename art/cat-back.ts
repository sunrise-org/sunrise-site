// A seated cat seen from behind, watching something ahead and to its left: back, head, ears and a swaying tail.
import type { Coat } from "./cat.ts";
import { clamp, mix, Pixels, rng, type RGB } from "./core.ts";

export type BackPose = { tail: number; curl: number; earLeft: number; earRight: number; head: number; breath: number };

export const BACK_W = 46;
export const BACK_H = 40;
const GROUND = 38;

const inEllipse = (cx: number, cy: number, rx: number, ry: number, x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

function inTriangle(px: number, py: number, a: number[], b: number[], c: number[]) {
  const s = (p: number[], q: number[]) => (px - q[0]) * (p[1] - q[1]) - (p[0] - q[0]) * (py - q[1]);
  const d1 = s(a, b), d2 = s(b, c), d3 = s(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

const bezier = (p: number[][], t: number) => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]);
};

// Draws one cat with its back to the viewer; the light comes from the left, where the sun is.
export function drawCatBack(out: Pixels, coat: Coat, p: BackPose, ox: number, oy: number, scale = 1) {
  const px = new Pixels(BACK_W, BACK_H);
  const cx = 20, b = p.breath * 0.4;
  const haunch = { x: cx, y: GROUND - 6 * scale, rx: 11.5 * scale, ry: 6.2 * scale };
  const back = { x: cx, y: GROUND - 15 * scale, rx: (8 + b) * scale, ry: 9.5 * scale };
  const head = { x: cx - 0.8 + p.head, y: GROUND - 26.5 * scale, rx: 6.6 * scale, ry: 5.9 * scale };
  const shade = (x: number, y: number, c: RGB) => {
    // lit along the left rim, shadowed on the right and low down
    const left = clamp((cx - x) / (11 * scale)), right = clamp((x - cx) / (11 * scale));
    let k = mix(c, coat.light, left * 0.55);
    k = mix(k, coat.shade, right * 0.6 + clamp((y - (GROUND - 4)) / 4) * 0.4);
    return k;
  };
  // tail first, so the body sits over its root
  const sway = p.tail, curl = p.curl;
  const tail = [[cx + 7 * scale, GROUND - 1], [cx + 15 * scale, GROUND], [cx + (19 + sway * 2.5) * scale, GROUND - (7 + curl * 3) * scale], [cx + (16 + sway * 4.5) * scale, GROUND - (13 + curl * 4) * scale]];
  for (let t = 0; t <= 1; t += 0.02) {
    const [x, y] = bezier(tail, t), r = (1.9 - t * 0.6) * (coat.tailWidth > 1 ? 1.15 : 1) * scale;
    for (let j = -2; j <= 2; j++) {
      for (let i = -2; i <= 2; i++) {
        if (Math.hypot(i, j) > r) continue;
        let c = coat.base;
        if (coat.pattern === "points") c = mix(coat.base, coat.mark, clamp(t * 1.6));
        else if (Math.floor(t * 7) % 2) c = coat.mark;
        px.set(x + i, y + j, shade(x + i, y + j, c));
      }
    }
  }
  for (let y = 0; y < BACK_H; y++) {
    for (let x = 0; x < BACK_W; x++) {
      const inBody = inEllipse(haunch.x, haunch.y, haunch.rx, haunch.ry, x, y) || inEllipse(back.x, back.y, back.rx, back.ry, x, y);
      const inHead = inEllipse(head.x, head.y, head.rx, head.ry, x, y);
      // two ears; a flick folds one back for a moment
      const ear = (side: number, flick: number) => {
        const bx = head.x + side * 3.6 * scale, by = head.y - 3.4 * scale;
        const tip = [bx + side * (1.2 + flick * 1.8) * scale, by - (5.2 - flick * 2.4) * scale];
        return inTriangle(x, y, [bx - 2.6 * scale, by + 1], [bx + 2.6 * scale, by + 1], tip);
      };
      const inEar = ear(-1, p.earLeft) || ear(1, p.earRight);
      if (!inBody && !inHead && !inEar) continue;
      let c = coat.base;
      if (inEar) c = coat.pattern === "points" ? coat.mark : mix(coat.base, coat.mark, 0.35);
      else if (inHead) {
        // the back of the head darkens toward the ears; a Siamese's points show there
        const top = clamp((head.y - y) / head.ry + 0.3);
        c = mix(coat.base, coat.pattern === "points" ? coat.mark : coat.shade, top * (coat.pattern === "points" ? 0.55 : 0.25));
        // a sliver of cheek on the sun side, since the head is turned a little that way
        if (x < head.x - head.rx + 2 && y > head.y) c = mix(c, coat.cream, 0.5);
      } else if (coat.pattern === "stripes") {
        // stripes run across the back, bending with it
        const band = Math.floor((y + Math.abs(x - cx) * 0.35) / 3.2);
        if (band % 2 && y < GROUND - 5) c = mix(coat.base, coat.mark, 0.85);
      } else if (y > GROUND - 4) c = mix(coat.base, coat.shade, 0.4);
      px.set(x, y, shade(x, y, c));
    }
  }
  // the spine and the shoulder blades read as a soft darker line
  for (let y = Math.round(back.y - back.ry + 3); y < GROUND - 6; y++) px.set(cx + 0.5, y, mix(px.data[(y * BACK_W + cx) * 4] ? coat.base : coat.base, coat.shade, 0.35), 0.5);
  // outline the cat so it reads against the meadow
  const d = px.data, solid = (x: number, y: number) => x >= 0 && y >= 0 && x < BACK_W && y < BACK_H && d[(y * BACK_W + x) * 4 + 3] > 0;
  for (let y = 0; y < BACK_H; y++) {
    for (let x = 0; x < BACK_W; x++) {
      const o = (y * BACK_W + x) * 4;
      if (solid(x, y)) out.set(ox + x, oy + y, [d[o], d[o + 1], d[o + 2]]);
      else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.set(ox + x, oy + y, coat.outline);
    }
  }
}

// Slow, quiet life for a watching cat: breathing, a tail that sways and sometimes flicks, an ear now and then.
export function backPoser(seed: number, pace = 1) {
  const r = rng(seed), phase = r() * 10;
  const flicks: number[] = [], ears: [number, number][] = [];
  let at = 1500 + r() * 3000;
  for (let i = 0; i < 400; i++) {
    flicks.push(at);
    at += (5000 + r() * 9000) * pace;
  }
  at = 2500 + r() * 4000;
  for (let i = 0; i < 400; i++) {
    ears.push([at, r() < 0.5 ? -1 : 1]);
    at += (4000 + r() * 8000) * pace;
  }
  const pulse = (t: number, start: number, length: number) => {
    const k = (t - start) / length;
    return k < 0 || k > 1 ? 0 : Math.sin(k * Math.PI);
  };
  return (t: number): BackPose => {
    let flick = 0, earLeft = 0, earRight = 0;
    for (const f of flicks) {
      if (f > t) break;
      flick = Math.max(flick, pulse(t, f, 900 * pace));
    }
    for (const [e, side] of ears) {
      if (e > t) break;
      const k = pulse(t, e, 320);
      if (side < 0) earLeft = Math.max(earLeft, k);
      else earRight = Math.max(earRight, k);
    }
    return {
      tail: Math.sin(t / (1500 * pace) + phase) * 0.45 + flick * 0.9,
      curl: Math.sin(t / (2300 * pace) + phase) * 0.3 + flick * 0.6,
      earLeft,
      earRight,
      head: Math.sin(t / (7000 * pace) + phase) * 0.6 - 0.3,
      breath: (Math.sin(t / (2800 * pace) + phase) + 1) / 2,
    };
  };
}
