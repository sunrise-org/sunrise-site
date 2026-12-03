// A small rust-orange crab: drawn from a few shapes per pose, with its own authored actions (crab-actions below).
import { clamp, hex, lerp, mix, Pixels, rng, smooth, type RGB } from "./core.ts";

export type CrabPose = {
  x: number; // sideways shift in pixels
  bob: number; // body height, 0 rest, 1 up
  walk: number; // leg phase, in cycles
  clawL: number; // 0 down, 1 raised
  clawR: number;
  open: number; // pincers, 0 shut, 1 open
  eyes: number; // 1 open, 0 shut
  stalks: number; // eye stalks, 0 tucked, 1 up
  wave: number; // the raised claw's sway
};

export const CRAB_REST: CrabPose = { x: 0, bob: 0, walk: 0, clawL: 0, clawR: 0, open: 0, eyes: 1, stalks: 1, wave: 0 };

export const CRAB_W = 40;
export const CRAB_H = 20;
const GROUND = 18;

const SHELL = hex("#e2622f"), SHELL_LIT = hex("#f59a5c"), SHELL_SHADE = hex("#b1441f"), LINE = hex("#3a1c14");
const EYE = hex("#1d1213"), EYE_LIT = hex("#fff3e0"), LEG = hex("#c4542a");

const inEllipse = (cx: number, cy: number, rx: number, ry: number, x: number, y: number) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// Draws the crab at (ox, oy), its feet on row oy + GROUND.
export function drawCrab(out: Pixels, p: CrabPose, ox: number, oy: number) {
  const px = new Pixels(CRAB_W, CRAB_H);
  const cx = CRAB_W / 2 + p.x, cy = GROUND - 6 - p.bob;
  // legs: three a side, stepping in turn while it walks
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lift = Math.max(0, Math.sin((p.walk + i / 3 + (side > 0 ? 0.5 : 0)) * Math.PI * 2)) * 1.5;
      const hip = cx + side * (3 + i * 2.2), knee = cx + side * (7 + i * 2.6), foot = cx + side * (8 + i * 3);
      const kneeY = cy - 0.5 - lift, footY = GROUND - lift;
      for (let t = 0; t <= 1; t += 0.12) px.set(lerp(hip, knee, t), lerp(cy + 1, kneeY, t), LEG);
      for (let t = 0; t <= 1; t += 0.12) px.set(lerp(knee, foot, t), lerp(kneeY, footY, t), LEG);
    }
  }
  // the shell: a wide oval, lit from above, with a darker rim and two small spots
  for (let y = -5; y <= 4; y++) {
    for (let x = -9; x <= 9; x++) {
      if (!inEllipse(0, 0, 8.6, 4.4, x, y)) continue;
      const k = (y + 5) / 9;
      let c: RGB = k < 0.3 ? SHELL_LIT : k > 0.78 ? SHELL_SHADE : SHELL;
      if (Math.abs(x) > 7 && k > 0.4) c = mix(c, SHELL_SHADE, 0.6);
      px.set(cx + x, cy + y, c);
    }
  }
  px.set(cx - 3, cy - 2, SHELL_LIT);
  px.set(cx + 4, cy - 1, SHELL_LIT);
  // arms and claws: each claw rises from beside the shell and opens a notch at its tip
  for (const [side, raise] of [[-1, p.clawL], [1, p.clawR]] as const) {
    const sway = raise * p.wave * side;
    const ax = cx + side * 6, ay = cy - 1;
    const hx = cx + side * lerp(11.5, 9, raise) + sway, hy = lerp(cy - 4, cy - 11, smooth(raise));
    for (let t = 0; t <= 1; t += 0.1) px.set(lerp(ax, hx, t), lerp(ay, hy, t), LEG);
    for (let y = -3; y <= 3; y++) {
      for (let x = -3; x <= 3; x++) {
        if (!inEllipse(0, 0, 3.4, 2.8, x, y)) continue;
        const notch = p.open * 1.6;
        if (y <= -1 + notch * 0.2 && y >= -1 - notch && x * side > 0.5) continue;
        const lit = y < -1 || x * side < -1;
        px.set(hx + x, hy + y, lit ? SHELL_LIT : SHELL);
      }
    }
  }
  // eyes on stalks, and a small smile
  for (const side of [-1, 1]) {
    const ex = cx + side * 2.5, top = cy - 4 - p.stalks * 3;
    for (let y = cy - 4; y > top; y--) px.set(ex, y, SHELL_SHADE);
    if (p.eyes > 0.5) {
      px.rect(ex - 1, top - 1, 2, 2, EYE);
      px.set(ex - 1, top - 1, EYE_LIT);
    } else px.rect(ex - 1, top, 2, 1, EYE);
  }
  px.set(cx - 1, cy + 1, LINE);
  px.set(cx, cy + 2, LINE);
  px.set(cx + 1, cy + 1, LINE);
  // outline every opaque pixel's empty neighbours, so the crab reads on any background
  const d = px.data, solid = (x: number, y: number) => x >= 0 && y >= 0 && x < CRAB_W && y < CRAB_H && d[(y * CRAB_W + x) * 4 + 3] > 0;
  for (let y = 0; y < CRAB_H; y++) {
    for (let x = 0; x < CRAB_W; x++) {
      if (solid(x, y)) out.set(ox + x, oy + y, [d[(y * CRAB_W + x) * 4], d[(y * CRAB_W + x) * 4 + 1], d[(y * CRAB_W + x) * 4 + 2]]);
      else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.set(ox + x, oy + y, LINE);
    }
  }
}

type Key = { at: number; pose: Partial<CrabPose> };
export type CrabAction = { name: string; keys: Key[] };

const steps = (from: number, to: number, start: number, ms: number, n: number): Key[] =>
  Array.from({ length: n + 1 }, (_, i) => ({ at: start + (i * ms) / n, pose: { x: lerp(from, to, i / n), walk: i / 2, bob: i % 2 ? 0.6 : 0 } }));

// Every action starts and ends at rest, where the crab began.
export const CRAB_ACTIONS: CrabAction[] = [
  { name: "blink", keys: [{ at: 0, pose: {} }, { at: 60, pose: { eyes: 0 } }, { at: 180, pose: {} }] },
  { name: "wave", keys: [{ at: 0, pose: {} }, { at: 300, pose: { clawR: 1 } }, ...[0, 1, 2, 3].map((i) => ({ at: 500 + i * 220, pose: { clawR: 1, wave: i % 2 ? -1.5 : 1.5, open: 0.6 } })), { at: 1500, pose: { clawR: 1 } }, { at: 1850, pose: {} }] },
  { name: "snap", keys: [{ at: 0, pose: {} }, { at: 250, pose: { clawL: 0.6, clawR: 0.6 } }, ...[0, 1, 2, 3].map((i) => ({ at: 400 + i * 160, pose: { clawL: 0.6, clawR: 0.6, open: i % 2 ? 0 : 1 } })), { at: 1150, pose: {} }] },
  { name: "scuttle", keys: [{ at: 0, pose: {} }, ...steps(0, -7, 120, 900, 8).slice(1), { at: 1500, pose: { x: -7 } }, ...steps(-7, 0, 1600, 900, 8).slice(1), { at: 2600, pose: {} }] },
  { name: "tuck", keys: [{ at: 0, pose: {} }, { at: 250, pose: { stalks: 0, bob: -0.5 } }, { at: 1600, pose: { stalks: 0, bob: -0.5 } }, { at: 1800, pose: { stalks: 0.4, bob: -0.5 } }, { at: 2300, pose: { stalks: 0.4, bob: -0.5 } }, { at: 2600, pose: {} }] },
];

const WEIGHTS: Record<string, number> = { wave: 2, snap: 2, scuttle: 3, tuck: 1 };

export class Crab {
  private action: CrabAction | null = null;
  private started = 0;
  private nextAt: number;
  private nextBlink: number;
  private last = "";
  private readonly random: () => number;
  constructor(seed = 3, now = 0) {
    this.random = rng(seed);
    this.nextAt = now + 1500 + this.random() * 2500;
    this.nextBlink = now + 1800;
  }

  get doing() {
    return this.action?.name ?? "rest";
  }

  play(name: string, now: number) {
    const a = CRAB_ACTIONS.find((x) => x.name === name);
    if (!a || this.action) return false;
    this.action = a;
    this.started = now;
    return true;
  }

  pose(now: number): CrabPose {
    if (this.action) {
      const keys = this.action.keys;
      if (now - this.started >= keys[keys.length - 1].at) {
        if (this.action.name !== "blink") {
          this.last = this.action.name;
          this.nextAt = now + 3000 + this.random() * 5000;
        }
        this.action = null;
      }
    } else if (now >= this.nextAt) {
      const options = Object.keys(WEIGHTS).filter((n) => n !== this.last);
      let pick = this.random() * options.reduce((s, n) => s + WEIGHTS[n], 0);
      const name = options.find((n) => (pick -= WEIGHTS[n]) <= 0) ?? options[0];
      this.play(name, now);
    } else if (now >= this.nextBlink) {
      this.play("blink", now);
      this.nextBlink = now + 2500 + this.random() * 3000;
    }
    const idle = { ...CRAB_REST, bob: (Math.sin(now / 900) + 1) * 0.25 };
    if (!this.action) return idle;
    const keys = this.action.keys, t = now - this.started;
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].at) i++;
    const a = keys[i], b = keys[i + 1], k = smooth(clamp((t - a.at) / (b.at - a.at || 1)));
    const pa = { ...idle, ...a.pose }, pb = { ...idle, ...b.pose }, out = { ...idle };
    for (const key of Object.keys(out) as (keyof CrabPose)[]) out[key] = lerp(pa[key], pb[key], k);
    return out;
  }
}
