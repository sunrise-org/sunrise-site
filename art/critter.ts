// One animal on its own small canvas, standing on the canvas's bottom edge: a crab, or a cat from the window scene.
import { Pixels, rng } from "./core.ts";
import { CAT_H, CAT_W, drawCat } from "./cat.ts";
import { Cat, SIAMESE_WAYS, Stage, TABBY_WAYS, type State } from "./cat-actions.ts";
import { Crab, CRAB_H, CRAB_W, drawCrab } from "./crab.ts";

export type CritterKind = "crab" | "siamese" | "tabby";

export const CRITTER_SIZE: Record<CritterKind, [number, number]> = {
  crab: [CRAB_W, CRAB_H + 1],
  siamese: [CAT_W, CAT_H - 1],
  tabby: [CAT_W, CAT_H - 1],
};

export function critter(kind: CritterKind, seed = 4, start: State = "sit") {
  const [w, h] = CRITTER_SIZE[kind];
  const px = new Pixels(w, h);
  const stage = new Stage();
  const crab = kind === "crab" ? new Crab(seed) : null;
  const cat = crab ? null : new Cat(kind === "siamese" ? SIAMESE_WAYS : TABBY_WAYS, stage, rng(seed), start);
  const shadow = (from: number, to: number) => {
    for (let x = from; x < to; x++) px.set(x, h - 1, [30, 20, 18], Math.min(x - from, to - 1 - x) < 2 ? 0.2 : 0.4);
  };
  return {
    w, h, stage,
    render(t: number) {
      px.clear();
      if (crab) {
        const p = crab.pose(t);
        shadow(Math.round(8 + p.x), Math.round(32 + p.x));
        drawCrab(px, p, 0, h - 1 - CRAB_H + 1);
      } else if (cat) {
        const p = cat.pose(t);
        shadow(6, p.crouch > 0.5 ? 38 : 30);
        drawCat(px, cat.ways.coat, p, 0, -1);
      }
      return px;
    },
  };
}

// Runs a critter on a canvas; returns a function that stops it.
export function startCritter(canvas: HTMLCanvasElement, kind: CritterKind, opts: { paused?: () => boolean; seed?: number; start?: State } = {}) {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const c = critter(kind, opts.seed, opts.start);
  canvas.width = c.w;
  canvas.height = c.h;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf = 0, visible = true, clock = 0, prev = 0;
  const draw = () => g.putImageData(c.render(clock).image(), 0, 0);
  const loop = (t: number) => {
    const paused = opts.paused?.() ?? false;
    c.stage.paused = paused;
    if (!paused && prev) clock += Math.min(t - prev, 100);
    prev = t;
    draw();
    raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
    if (!raf) prev = 0;
  };
  const wake = () => {
    if (!raf && visible && !document.hidden && !still) raf = requestAnimationFrame(loop);
  };
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  draw();
  seen.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  wake();
  return () => {
    cancelAnimationFrame(raf);
    seen.disconnect();
    document.removeEventListener("visibilitychange", wake);
  };
}
