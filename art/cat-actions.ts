// What the cats do: authored actions as key poses over time, each cat's temperament, one loud action at a time.
import { clamp, lerp, smooth } from "./core.ts";
import { type Coat, type Pose, SIAMESE, SIT, TABBY } from "./cat.ts";

type Key = { at: number; pose: Partial<Pose> };
export type State = "sit" | "loaf" | "sleep";

export type Action = {
  name: string;
  from: State;
  to?: State;
  loud: boolean;
  keys: Key[];
};

export const REST: Record<State, Partial<Pose>> = {
  sit: {},
  loaf: { crouch: 1, tailWrap: 1, tailCurl: 0 },
  sleep: { crouch: 1, tailWrap: 1, tailCurl: 0, eyes: 0, headY: 3.5, headX: -2, tilt: 0.45, turn: 0.35, earNear: 0.4 },
};

// A whole pose in a state, for keys of actions that change state.
const full = (state: State, extra: Partial<Pose> = {}): Partial<Pose> => ({ ...SIT, ...REST[state], ...extra });

// Each action starts and ends on its state's rest pose; the keys in between are the performance.
export const ACTIONS: Action[] = [
  { name: "blink", from: "sit", loud: false, keys: [{ at: 0, pose: {} }, { at: 70, pose: { eyes: 0 } }, { at: 170, pose: { eyes: 0 } }, { at: 240, pose: {} }] },
  { name: "slow blink", from: "loaf", loud: false, keys: [{ at: 0, pose: {} }, { at: 300, pose: { eyes: 0 } }, { at: 900, pose: { eyes: 0 } }, { at: 1200, pose: {} }] },
  { name: "ear flick", from: "sit", loud: false, keys: [{ at: 0, pose: {} }, { at: 60, pose: { earNear: 1 } }, { at: 160, pose: { earNear: 0.2 } }, { at: 230, pose: { earNear: 0.9 } }, { at: 380, pose: {} }] },
  { name: "ear flick", from: "loaf", loud: false, keys: [{ at: 0, pose: {} }, { at: 70, pose: { earFar: 1 } }, { at: 260, pose: {} }] },
  { name: "ear flick", from: "sleep", loud: false, keys: [{ at: 0, pose: {} }, { at: 80, pose: { earNear: 1 } }, { at: 320, pose: {} }] },
  { name: "tail flick", from: "sit", loud: false, keys: [{ at: 0, pose: {} }, { at: 180, pose: { tailCurl: 0.9, tailSway: 0.8 } }, { at: 420, pose: { tailCurl: 0.6, tailSway: -0.4 } }, { at: 800, pose: {} }] },
  {
    name: "look at you", from: "sit", loud: true,
    keys: [{ at: 0, pose: {} }, { at: 120, pose: { earNear: 0.4, headY: -0.5 } }, { at: 380, pose: { turn: 1, headY: -0.5 } }, { at: 2200, pose: { turn: 1 } }, { at: 2400, pose: { turn: 1, eyes: 0 } }, { at: 2550, pose: { turn: 1 } }, { at: 3000, pose: {} }],
  },
  {
    name: "head tilt", from: "sit", loud: true,
    keys: [{ at: 0, pose: {} }, { at: 300, pose: { turn: 1, earFar: 0.3 } }, { at: 700, pose: { turn: 1, tilt: -0.34, headX: -0.5 } }, { at: 1900, pose: { turn: 1, tilt: -0.3 } }, { at: 2300, pose: { turn: 1, tilt: 0.06 } }, { at: 2800, pose: {} }],
  },
  {
    name: "lick paw", from: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 260, pose: { lean: -0.6, headY: 0.5 } },
      { at: 700, pose: { paw: 1, headY: 1.5, tilt: 0.3 } },
      ...[0, 1, 2, 3].flatMap((i) => [
        { at: 900 + i * 420, pose: { paw: 1, headY: 1.5, tilt: 0.3, tongue: 1, eyes: 0 } },
        { at: 1110 + i * 420, pose: { paw: 1, headY: 2.2, tilt: 0.42, tongue: 0, eyes: 0 } },
      ]),
      { at: 2900, pose: { paw: 1, headY: 1.2, tilt: 0.55, eyes: 0 } },
      { at: 3400, pose: { paw: 0.9, headY: -0.5, tilt: -0.2, eyes: 0 } },
      { at: 3800, pose: { paw: 0, headY: 0.4 } },
      { at: 4300, pose: {} },
    ],
  },
  {
    name: "yawn", from: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 350, pose: { headY: 0.6, eyes: 0.3, earNear: 0.4, earFar: 0.4 } },
      { at: 900, pose: { headY: -1, tilt: -0.35, mouth: 0.6, eyes: 0, earNear: 0.8, earFar: 0.7 } },
      { at: 1500, pose: { headY: -1.2, tilt: -0.4, mouth: 1, eyes: 0, earNear: 0.9, earFar: 0.8 } },
      { at: 1900, pose: { headY: -0.6, tilt: -0.2, mouth: 0.2, eyes: 0 } },
      { at: 2100, pose: { tilt: 0.12, eyes: 0 } },
      { at: 2250, pose: { tilt: -0.12, eyes: 0 } },
      { at: 2700, pose: {} },
    ],
  },
  {
    name: "watch a bird", from: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 260, pose: { earNear: 0, earFar: 0, headY: -0.4 } },
      { at: 700, pose: { headY: -1.6, headX: 0.6, tilt: -0.32, tailCurl: 0.6 } },
      ...[0, 1, 2].flatMap((i) => [
        { at: 1300 + i * 260, pose: { headY: -1.6, headX: 0.6, tilt: -0.32, tailCurl: 0.6, mouth: 0.3, tailSway: 0.5 } },
        { at: 1430 + i * 260, pose: { headY: -1.6, headX: 0.6, tilt: -0.32, tailCurl: 0.6, mouth: 0, tailSway: -0.3 } },
      ]),
      { at: 2400, pose: { headY: -1.2, headX: 1.2, tilt: -0.1, tailCurl: 0.5 } },
      { at: 3300, pose: { headY: -1.2, headX: 1.2, tilt: -0.1, tailCurl: 0.5 } },
      { at: 3900, pose: {} },
    ],
  },
  {
    name: "groom chest", from: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 400, pose: { headY: 2.6, headX: -1, tilt: 0.65, lean: 0.3 } },
      ...[0, 1, 2, 3, 4].flatMap((i) => [
        { at: 600 + i * 340, pose: { headY: 2.6, headX: -1, tilt: 0.65, lean: 0.3, tongue: 1, eyes: 0 } },
        { at: 770 + i * 340, pose: { headY: 3.1, headX: -1.2, tilt: 0.72, lean: 0.3, tongue: 0, eyes: 0 } },
      ]),
      { at: 2500, pose: { headY: 1, tilt: 0.2, eyes: 0.6 } },
      { at: 2900, pose: {} },
    ],
  },
  {
    name: "big stretch", from: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 500, pose: { lean: 1.4, crouch: 0.3, headY: 1 } },
      { at: 1200, pose: { lean: 2.4, crouch: 0.6, headY: 2.2, headX: 1.5, tilt: -0.2, eyes: 0, mouth: 0.5, earNear: 0.6, earFar: 0.6, tailCurl: 0.9 } },
      { at: 1900, pose: { lean: 2.4, crouch: 0.6, headY: 2.2, headX: 1.5, tilt: -0.2, eyes: 0, mouth: 0.8, earNear: 0.7, earFar: 0.7, tailCurl: 1 } },
      { at: 2500, pose: { lean: 0.8, crouch: 0.2, headY: 0.4, eyes: 0.4 } },
      { at: 3000, pose: {} },
    ],
  },
  {
    name: "dream", from: "sleep", loud: false,
    keys: [
      { at: 0, pose: {} },
      { at: 120, pose: { earFar: 0.8 } },
      { at: 260, pose: { earFar: 0.1, mouth: 0.15 } },
      { at: 420, pose: { earFar: 0.7, mouth: 0 } },
      { at: 900, pose: {} },
    ],
  },
  {
    name: "lie down", from: "sit", to: "loaf", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 400, pose: { lean: 1, headY: 0.6, tailCurl: 0 } },
      { at: 1200, pose: { crouch: 0.6, lean: 1.2, tailWrap: 0.5, tailCurl: 0 } },
      { at: 1700, pose: { crouch: 1.08, tailWrap: 0.9, tailCurl: 0 } },
      { at: 2100, pose: full("loaf") },
    ],
  },
  {
    name: "doze off", from: "loaf", to: "sleep", loud: false,
    keys: [{ at: 0, pose: {} }, { at: 900, pose: { eyes: 0 } }, { at: 1400, pose: { eyes: 0.6 } }, { at: 2300, pose: { eyes: 0, headY: 1.5, tilt: 0.2 } }, { at: 3600, pose: full("sleep") }],
  },
  {
    name: "wake and sit up", from: "sleep", to: "sit", loud: true,
    keys: [
      { at: 0, pose: {} },
      { at: 500, pose: full("sleep", { earNear: 0, earFar: 0.5 }) },
      { at: 1100, pose: full("loaf", { headY: -0.5 }) },
      { at: 1700, pose: full("loaf", { headY: -1, tilt: -0.35, mouth: 1, eyes: 0, earNear: 0.8 }) },
      { at: 2200, pose: full("loaf", { eyes: 0.5 }) },
      { at: 2700, pose: full("sit", { crouch: 0.4, lean: 1, tailWrap: 0.3, tailCurl: 0 }) },
      { at: 3300, pose: full("sit", { crouch: -0.06, lean: -0.4, tailCurl: 0.7 }) },
      { at: 3800, pose: full("sit") },
    ],
  },
];

export type Temperament = {
  coat: Coat;
  weights: Record<string, number>;
  rest: [number, number];
  pace: number;
  blinkEvery: [number, number];
  breathEvery: number;
};

// The Siamese is curious and alert; the tabby is sleepy and slow.
export const SIAMESE_WAYS: Temperament = {
  coat: SIAMESE,
  weights: { "look at you": 3, "head tilt": 3, "ear flick": 4, "tail flick": 3, "lick paw": 1, yawn: 0.6, "lie down": 0.35, "doze off": 0.4, "slow blink": 1, "wake and sit up": 1.2, "watch a bird": 3, "groom chest": 1, "big stretch": 0.8, dream: 1 },
  rest: [2500, 6500],
  pace: 1,
  blinkEvery: [2500, 5500],
  breathEvery: 2600,
};

export const TABBY_WAYS: Temperament = {
  coat: TABBY,
  weights: { yawn: 2.5, "lick paw": 2, "lie down": 1.8, "doze off": 2.5, "look at you": 1, "ear flick": 2, "tail flick": 1, "head tilt": 0.4, "slow blink": 2, "wake and sit up": 0.5, "watch a bird": 0.6, "groom chest": 2, "big stretch": 1.6, dream: 2.5 },
  rest: [4500, 11000],
  pace: 1.3,
  blinkEvery: [4000, 8000],
  breathEvery: 3600,
};

// Only one loud action plays at a time, across every cat on the page.
export class Stage {
  private holder: Cat | null = null;
  paused = false;
  claim(cat: Cat) {
    if (this.holder && this.holder !== cat) return false;
    this.holder = cat;
    return true;
  }
  release(cat: Cat) {
    if (this.holder === cat) this.holder = null;
  }
}

const sample = (keys: Key[], t: number, base: Pose): Pose => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1];
  const k = smooth(clamp((t - a.at) / (b.at - a.at || 1)));
  const pa = { ...base, ...a.pose }, pb = { ...base, ...b.pose };
  const out = { ...base };
  for (const key of Object.keys(out) as (keyof Pose)[]) out[key] = lerp(pa[key], pb[key], k);
  return out;
};

export class Cat {
  readonly ways: Temperament;
  state: State;
  private readonly stage: Stage;
  private readonly random: () => number;
  private action: Action | null = null;
  private started = 0;
  private nextAt: number;
  private nextBlink: number;
  private last = "";
  private lastAt: Record<string, number> = {};
  constructor(ways: Temperament, stage: Stage, random: () => number, start: State = "sit", now = 0) {
    this.ways = ways;
    this.stage = stage;
    this.random = random;
    this.state = start;
    this.nextAt = now + this.span(ways.rest);
    this.nextBlink = now + this.span(ways.blinkEvery);
  }

  get doing() {
    return this.action?.name ?? this.state;
  }

  private span([lo, hi]: [number, number]) {
    return lo + this.random() * (hi - lo);
  }

  private choose(now: number): Action | null {
    const options = ACTIONS.filter((a) => a.from === this.state && a.name !== "blink" && a.name !== this.last && now - (this.lastAt[a.name] ?? -1e9) > 12000);
    const total = options.reduce((s, a) => s + (this.ways.weights[a.name] ?? 0), 0);
    let pick = this.random() * total;
    for (const a of options) {
      pick -= this.ways.weights[a.name] ?? 0;
      if (pick <= 0) return a;
    }
    return null;
  }

  // Plays a named action now if the cat is in the right state, as the scene's own reactions do.
  play(name: string, now: number) {
    const a = ACTIONS.find((x) => x.name === name && x.from === this.state);
    if (!a || this.action || (a.loud && !this.stage.claim(this))) return false;
    this.action = a;
    this.started = now;
    return true;
  }

  // A deliberate pet interrupts an idle action and earns a brief grumpy look.
  react(now: number) {
    const current = this.pose(now);
    current.breath = 0;
    if (this.action?.loud) this.stage.release(this);
    const rest = full(this.state);
    // An awake cat just yells at you: head up, mouth wide, twice; only a sleeping one hisses.
    if (this.state !== "sleep") {
      const meow = { ...SIT, turn: 1, headY: -1.2, tilt: -0.18, earNear: 0, earFar: 0, eyes: 0.7, mouth: 1, tailCurl: 0.9 };
      this.action = { name: "meow", from: this.state, loud: false, keys: [
        { at: 0, pose: current },
        { at: 220, pose: { ...SIT, turn: 1, headY: -0.6, eyes: 1, tailCurl: 0.7 } },
        { at: 480, pose: { ...meow, tailSway: 0.6 } },
        { at: 900, pose: { ...meow, mouth: 0.85, tailSway: -0.4 } },
        { at: 1100, pose: { ...meow, mouth: 0.1, headY: -0.8, eyes: 1 } },
        { at: 1350, pose: { ...meow, tailSway: 0.5 } },
        { at: 1800, pose: { ...meow, mouth: 0.9 } },
        { at: 2150, pose: { ...SIT, turn: 1, eyes: 1, tailCurl: 0.6 } },
        { at: 2700, pose: rest },
      ] };
      this.started = now;
      return;
    }
    const hiss = { ...SIT, crouch: 0.1, turn: 1, headX: -1, earNear: 1, earFar: 1, anger: 1, mouth: 0.9, tailCurl: 0.8 };
    this.action = { name: "grumpy", from: this.state, loud: false, keys: [
      { at: 0, pose: current },
      { at: 180, pose: { ...current, eyes: 0.5, earNear: 0.8 } },
      { at: 450, pose: { ...SIT, crouch: 0.3, turn: 1, eyes: 1, earNear: 0.6, earFar: 0.6 } },
      { at: 700, pose: { ...hiss, tailSway: 0.9 } },
      { at: 1100, pose: { ...hiss, tailSway: -0.8, headY: -0.5 } },
      { at: 1500, pose: { ...hiss, tailSway: 0.6 } },
      { at: 1800, pose: { ...hiss, mouth: 0, anger: 0.7, eyes: 0.5 } },
      { at: 2200, pose: full("loaf", { turn: 1, eyes: 0.5 }) },
      { at: 2800, pose: rest },
    ] };
    this.started = now;
  }

  pose(now: number): Pose {
    const pace = this.ways.pace;
    if (!this.stage.paused) {
      if (this.action) {
        const end = this.action.keys[this.action.keys.length - 1].at * pace;
        if (now - this.started >= end) {
          if (this.action.loud) this.stage.release(this);
          this.state = this.action.to ?? this.state;
          if (this.action.name !== "blink") this.last = this.action.name;
          this.lastAt[this.action.name] = now;
          this.action = null;
          this.nextAt = now + this.span(this.ways.rest);
        }
      } else if (now >= this.nextAt) {
        const a = this.choose(now);
        if (a && (!a.loud || this.stage.claim(this))) {
          this.action = a;
          this.started = now;
        } else this.nextAt = now + 1500;
      } else if (now >= this.nextBlink && this.state === "sit") {
        this.play("blink", now);
        this.nextBlink = now + this.span(this.ways.blinkEvery);
      }
    }
    const rest: Pose = { ...SIT, ...REST[this.state] };
    let p = this.action ? sample(this.action.keys, (now - this.started) / pace, rest) : rest;
    // Always on and slow: breathing and a lazy tail.
    const breath = (Math.sin((now / this.ways.breathEvery) * Math.PI * 2) + 1) / 2;
    p = { ...p, breath: p.breath + breath * (this.state === "sleep" ? 1 : 0.7) };
    if (this.state === "sit") p.tailSway += Math.sin(now / 1700) * 0.25;
    return p;
  }
}
