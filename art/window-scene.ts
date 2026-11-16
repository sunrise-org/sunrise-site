// The home page's window on a Sunrise morning: the far town, the window and sill, the cats and the things on the sill.
import { CAT_H, drawCat } from "./cat.ts";
import { Cat, SIAMESE_WAYS, Stage, TABBY_WAYS } from "./cat-actions.ts";
import { BAYER4, clamp, hex, lerp, mix, Pixels, rng, type RGB } from "./core.ts";

const SKY = ["#a9bddb", "#bcc8e0", "#d4d2e0", "#ecd6d0", "#f6dcc4", "#fbe6c6"].map(hex);
const SUN = hex("#fff7e2");
const GLOW = hex("#ffe7bd");
const FAR = hex("#9aa7c6");
const MID = hex("#7d88a8");
const NEAR = hex("#5f6884");
const ROOF_LIT = hex("#f0c9a4");
const TREE = hex("#55685f");
const TREE_LIT = hex("#9fae86");
const WALL = hex("#2c2427");
const WALL_LIT = hex("#3a2f30");
const FRAME = hex("#3b2d2a");
const FRAME_LIT = hex("#c98d5e");
const SILL = hex("#5b4236");
const SILL_EDGE = hex("#efbe8d");
const LINEN = hex("#d8cab6");
const LINEN_SHADE = hex("#a39383");
const LINEN_LIT = hex("#fff1dc");

export type Layout = {
  w: number; h: number; wx: number; wy: number; ww: number; wh: number; sill: number;
  sunX: number; sunY: number; horizon: number; curtainX: number; curtainW: number; curtainLen: number; phone: boolean;
};

export function layoutFor(boxW: number, boxH: number): Layout {
  const phone = boxW / boxH < 1.15;
  const w = phone ? 240 : 384;
  const h = Math.max(170, Math.round((w * boxH) / boxW));
  if (phone) {
    const wx = 30, ww = w - 44, wh = Math.round(h * 0.3), wy = h - wh - 40, sill = wy + wh;
    return { w, h, wx, wy, ww, wh, sill, sunX: wx + ww * 0.72, sunY: wy + wh * 0.42, horizon: wy + wh * 0.8, curtainX: wx - 26, curtainW: 34, curtainLen: wh + 18, phone };
  }
  const wx = Math.round(w * 0.5), wy = 36, ww = w - wx - 26, wh = Math.round(h * 0.56), sill = wy + wh;
  return { w, h, wx, wy, ww, wh, sill, sunX: wx + ww * 0.74, sunY: wy + wh * 0.46, horizon: wy + wh * 0.8, curtainX: wx - 30, curtainW: 40, curtainLen: wh + 46, phone };
}

// The sky with its sun and glow, drawn once per size.
function paintSky(L: Layout) {
  const px = new Pixels(L.w, L.h);
  const n = SKY.length - 1;
  for (let y = L.wy; y < L.sill; y++) {
    const v = clamp((y - L.wy) / (L.horizon - L.wy)) * n, i = Math.min(n - 1, Math.floor(v)), f = v - i;
    for (let x = L.wx; x < L.wx + L.ww; x++) {
      const step = f > BAYER4[(y & 3) * 4 + (x & 3)] ? 1 : 0;
      let c = mix(SKY[i], SKY[i + 1], step ? Math.ceil(f * 6) / 6 : Math.floor(f * 6) / 6);
      const d = Math.hypot(x - L.sunX, (y - L.sunY) * 1.4);
      const glow = clamp(1 - d / 70);
      c = mix(c, GLOW, glow * glow * 0.7);
      px.set(x, y, c);
    }
  }
  const r = 7.5;
  for (let y = -r; y <= r; y++) {
    for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y);
      if (d > r) continue;
      px.set(L.sunX + x, L.sunY + y, d > r - 1.2 ? mix(SUN, GLOW, 0.5) : SUN);
    }
  }
  return px;
}

// Hills, houses with pitched roofs and sunlit gables, a chimney and round trees, drawn once per size.
function paintTown(L: Layout, seed = 11) {
  const px = new Pixels(L.w, L.h), r = rng(seed);
  const x0 = L.wx, x1 = L.wx + L.ww;
  for (let x = x0; x < x1; x++) {
    const hill = 4 + Math.round(Math.sin(x * 0.04) * 2.5 + Math.sin(x * 0.09 + 1) * 1.5);
    for (let y = L.horizon - 9 - hill; y < L.sill; y++) px.set(x, y, FAR);
  }
  const rows: [RGB, number, number][] = [[MID, -3, 0.75], [NEAR, 4, 1]];
  for (const [col, dy, scale] of rows) {
    let x = x0 - 6 + Math.round(r() * 6);
    const wall = mix(col, hex("#ffffff"), 0.08), lit = mix(col, ROOF_LIT, scale === 1 ? 0.7 : 0.4), roofDark = mix(col, hex("#000000"), 0.15);
    while (x < x1) {
      const bw = Math.round((11 + r() * 9) * scale), bh = Math.round((5 + r() * 5) * scale), base = L.horizon + dy, top = base - bh;
      const pitch = Math.ceil(bw / 2) - 1;
      for (let i = 0; i < bw; i++) for (let y = top; y < L.sill; y++) px.set(x + i, y, i >= bw - 2 ? lit : wall);
      for (let k = 0; k <= pitch; k++) {
        for (let i = k - 1; i <= bw - k; i++) px.set(x + i, top - k, roofDark);
        px.set(x + bw - k, top - k, lit);
      }
      for (let i = 2; i < bw - 3; i += 4) for (let y = top + 2; y < base - 1; y += 3) if (r() < 0.55) px.rect(x + i, y, 2, 1, mix(col, hex("#ffe6c0"), 0.55));
      if (scale === 1 && r() < 0.3) px.rect(x + Math.round(bw * 0.68), top - pitch + 1, 2, 3, roofDark);
      x += bw + 1 + Math.round(r() * 4);
    }
  }
  const treeBase = L.horizon + 10;
  let tx = x0 - 4;
  while (tx < x1) {
    const rad = 3 + Math.round(r() * 3), cy = treeBase - rad - Math.round(r() * 2);
    for (let y = -rad; y <= rad + 6; y++) for (let x = -rad; x <= rad; x++) {
      if (y <= rad && x * x + y * y > rad * rad + 1) continue;
      if (y > rad && Math.abs(x) > 1) continue;
      px.set(tx + x, cy + y, x > 0 && y < 0 && x * x + y * y > (rad - 2) * (rad - 2) ? TREE_LIT : TREE);
    }
    tx += rad + 2 + Math.round(r() * 4);
  }
  for (let y = treeBase; y < L.sill; y++) for (let x = x0; x < x1; x++) px.set(x, y, mix(TREE, NEAR, 0.45));
  return px;
}

// The room around the window: wall, light on the wall, frame, sill, and the things that don't move.
function paintRoom(L: Layout) {
  const px = new Pixels(L.w, L.h);
  px.rect(0, 0, L.w, L.h, WALL);
  // The morning light through the panes, falling on the wall to the left and down to the floor.
  const bands = [mix(WALL, WALL_LIT, 0.45), WALL_LIT, mix(WALL_LIT, hex("#4a3a37"), 0.5)];
  for (let y = L.wy + 4; y < L.h; y++) {
    const spread = (y - L.wy) * 0.85, reach = 54 + spread * 0.6;
    for (let x = Math.round(L.wx - reach); x < L.wx; x++) {
      const k = clamp(1 - (L.wx - x) / reach) * clamp(1.15 - (y - L.wy) / (L.h - L.wy));
      if (k > 0.12) px.set(x, y, bands[k > 0.62 ? 2 : k > 0.34 ? 1 : 0]);
    }
  }
  const { wx, wy, ww, wh, sill } = L;
  px.erase(wx, wy, ww, wh);
  const mull = wx + Math.round(ww * 0.36), rail = wy + Math.round(wh * 0.14);
  px.rect(wx - 6, wy - 6, ww + 12, 6, FRAME);
  px.rect(wx - 6, wy, 6, wh, FRAME);
  px.rect(wx + ww, wy, 6, wh, FRAME);
  px.rect(wx - 1, wy, 1, wh, FRAME_LIT);
  px.rect(mull - 2, wy, 4, wh, FRAME);
  px.rect(mull + 1, wy, 1, wh, FRAME_LIT);
  px.rect(wx, rail, ww, 3, FRAME);
  px.rect(wx, rail + 2, ww, 1, mix(FRAME, FRAME_LIT, 0.6));
  px.rect(mull + 2, wy + Math.round(wh * 0.55), 2, 3, hex("#d9a46a"));
  px.rect(wx - 14, sill, ww + 28, 5, SILL);
  px.rect(wx - 14, sill, ww + 28, 1, SILL_EDGE);
  px.rect(wx - 14, sill + 5, ww + 28, 2, hex("#3f2d27"));
  px.rect(wx - 14, sill + 7, ww + 28, 1, hex("#1d1618"));
  // A stack of books, a mug and a plant, lit from the window on their right.
  const bx = wx + ww - 32;
  px.rect(bx, sill - 4, 24, 4, hex("#6f4d5c"));
  px.rect(bx + 23, sill - 4, 1, 4, hex("#b98a92"));
  px.rect(bx + 2, sill - 7, 19, 3, hex("#4a6580"));
  px.rect(bx + 20, sill - 7, 1, 3, hex("#a8c2da"));
  px.rect(bx + 7, sill - 6, 6, 1, hex("#e2c27c"));
  px.rect(bx + 1, sill - 9, 17, 2, hex("#a57c4c"));
  px.rect(bx + 17, sill - 9, 1, 2, hex("#f0c48c"));
  const mx = wx + 10;
  px.rect(mx, sill - 8, 7, 8, hex("#d2c3b2"));
  px.rect(mx + 5, sill - 8, 2, 8, hex("#fff2dc"));
  px.rect(mx + 7, sill - 6, 2, 4, hex("#d2c3b2"));
  px.rect(mx, sill - 8, 7, 1, hex("#fff8ea"));
  px.rect(mx + 1, sill - 7, 4, 1, hex("#6b4330"));
  const pot = wx + ww - 64;
  px.rect(pot, sill - 9, 12, 9, hex("#c87d55"));
  px.rect(pot + 9, sill - 9, 3, 9, hex("#e9a27a"));
  px.rect(pot - 1, sill - 10, 14, 2, hex("#d98e64"));
  const leaf = (x: number, y: number, c: RGB) => {
    px.rect(x, y, 4, 3, c);
    px.rect(x + 1, y - 1, 2, 1, c);
    px.set(x + 3, y, mix(c, hex("#e8f2b4"), 0.6));
  };
  const leaves: [number, number][] = [[1, -15], [6, -19], [10, -14], [-3, -12], [13, -10], [3, -23], [-5, -6], [8, -26], [14, -18]];
  leaves.forEach(([lx, ly], i) => leaf(pot + lx, sill + ly, i % 3 ? hex("#6f9b4a") : hex("#8fbf5f")));
  for (let i = 0; i < 14; i++) px.set(pot + 13 + Math.round(Math.sin(i * 0.5)), sill - 3 + i, hex("#4f7b36"));
  leaf(pot + 13, sill + 4, hex("#6f9b4a"));
  leaf(pot + 12, sill + 9, hex("#8fbf5f"));
  return px;
}

// The curtain: gathered at the rod, three broad folds, a weighted hem; only the lower cloth moves.
function paintCurtain(px: Pixels, L: Layout, t: number) {
  const x0 = L.curtainX, w = L.curtainW, top = L.wy - 10, len = L.curtainLen;
  px.rect(x0 - 10, top - 3, w + 24, 2, hex("#6a564c"));
  px.rect(x0 - 12, top - 4, 3, 4, hex("#9a8270"));
  for (let i = 1; i < w; i += 5) px.rect(x0 + i, top - 3, 2, 4, hex("#b39a82"));
  const folds = 3;
  for (let y = 0; y < len; y++) {
    const k = y / len;
    const gather = lerp(0.8, 1, clamp(k * 2.5) ** 0.6);
    const sway = Math.sin(t * 0.5 + k * 2.2) * 1.8 * k * k;
    const width = Math.round(w * gather);
    const left = x0 + Math.round((w - width) / 2 + sway);
    for (let i = 0; i < width; i++) {
      const u = i / width;
      const phase = u * folds * Math.PI * 2;
      const ridge = Math.cos(phase) * 0.5 + 0.5;
      let c = ridge > 0.72 ? LINEN : ridge > 0.3 ? mix(LINEN, LINEN_SHADE, 0.45) : LINEN_SHADE;
      if (u > 0.84) c = mix(c, LINEN_LIT, clamp((u - 0.84) / 0.16) * 0.9);
      if (y < 3) c = mix(c, LINEN_SHADE, 0.4);
      px.set(left + i, top + y, c);
    }
    // the hem: each fold hangs a little lower, and the hem is a darker, heavier band
    if (k > 0.94) {
      for (let i = 0; i < width; i++) {
        const u = i / width, drop = Math.round((Math.cos(u * folds * Math.PI * 2) * 0.5 + 0.5) * 2);
        px.set(left + i, top + y + drop, mix(LINEN_SHADE, hex("#7d6d61"), 0.55));
      }
    }
  }
}

type Cloud = { x: number; y: number; w: number; sp: number; lumps: number[] };

export class WindowScene {
  private L: Layout;
  private sky!: Pixels;
  private town!: Pixels;
  private room!: Pixels;
  private frame!: Pixels;
  private clouds: Cloud[] = [];
  readonly stage = new Stage();
  readonly cats: Cat[];
  private steam = Array.from({ length: 5 }, (_, i) => i / 5);
  private motes: [number, number, number][] = [];

  constructor(boxW: number, boxH: number, seed = 7) {
    const r = rng(seed);
    this.cats = [new Cat(SIAMESE_WAYS, this.stage, r, "sit"), new Cat(TABBY_WAYS, this.stage, r, "sleep")];
    this.L = layoutFor(boxW, boxH);
    this.build();
  }

  get layout() {
    return this.L;
  }

  resize(boxW: number, boxH: number) {
    this.L = layoutFor(boxW, boxH);
    this.build();
  }

  private build() {
    const L = this.L, r = rng(19);
    this.sky = paintSky(L);
    this.town = paintTown(L);
    this.room = paintRoom(L);
    this.frame = new Pixels(L.w, L.h);
    this.clouds = Array.from({ length: L.phone ? 3 : 5 }, (_, i) => ({
      x: L.wx + r() * L.ww * 1.3, y: L.wy + 6 + i * (L.wh * 0.09) + r() * 4, w: 26 + r() * 30, sp: 0.5 + r() * 0.5,
      lumps: Array.from({ length: 4 }, () => r()),
    }));
    this.motes = Array.from({ length: L.phone ? 8 : 14 }, () => [r(), r(), r()]);
  }

  private cloud(px: Pixels, c: Cloud, x: number) {
    const L = this.L;
    const near = clamp(1 - Math.abs(x + c.w / 2 - L.sunX) / 120);
    const body = mix(hex("#c9cde0"), hex("#e8d6d4"), near), lit = mix(hex("#fff4e8"), hex("#fff1d6"), near), base = mix(hex("#a7afc9"), hex("#d6b6b4"), near);
    for (let i = 0; i < c.w; i++) {
      const lump = Math.round(2 + c.lumps[Math.floor((i / c.w) * 4)] * 3 * Math.sin((i / c.w) * Math.PI));
      for (let j = -lump; j < 2; j++) px.set(x + i, c.y + j, j === -lump ? lit : j >= 1 ? base : body);
    }
  }

  // Draws one frame at time t (ms) into the scene's own pixels and returns them.
  render(t: number) {
    const L = this.L, px = this.frame, s = t / 1000;
    px.data.set(this.sky.data);
    for (const c of this.clouds) this.cloud(px, c, ((c.x - L.wx + s * c.sp) % (L.ww * 1.4)) + L.wx - L.ww * 0.25);
    // A thin cloud band across the sun's lower half.
    for (let i = -14; i < 16; i++) px.set(L.sunX + i, L.sunY + 3, mix(hex("#e9d4cc"), hex("#fff2de"), clamp(1 - Math.abs(i) / 16)));
    for (let i = -10; i < 8; i++) px.set(L.sunX + i + 3, L.sunY + 4, hex("#dcc6c4"));
    px.over(this.town);
    px.over(this.room);
    paintCurtain(px, L, s);
    const siamese = this.cats[0], tabby = this.cats[1];
    drawCat(px, siamese.ways.coat, siamese.pose(t), L.wx + Math.round(L.ww * (L.phone ? 0.08 : 0.14)), L.sill - CAT_H + 1);
    drawCat(px, tabby.ways.coat, tabby.pose(t), L.wx + Math.round(L.ww * (L.phone ? 0.38 : 0.42)), L.sill - CAT_H + 1);
    // Steam from the mug, and a little dust in the light.
    const mx = L.wx + 12;
    this.steam.forEach((p, i) => {
      const k = (p + s * 0.12) % 1;
      px.set(mx + Math.round(Math.sin(s * 1.3 + i * 2) * 1.2), L.sill - 10 - k * 12, mix(hex("#f6ece2"), WALL_LIT, k), 0.7 * (1 - k));
    });
    for (const [a, b, c] of this.motes) {
      const y = L.wy + ((b * L.wh + s * (1 + c * 1.5)) % L.wh);
      const x = L.wx - 4 - a * 50 - (y - L.wy) * 0.5 + Math.sin(s * 0.4 + c * 9) * 2;
      px.set(x, y, hex("#f7dfba"), 0.35 + 0.35 * Math.abs(Math.sin(s * 0.7 + c * 10)));
    }
    return px;
  }
}

// Runs the scene on a canvas sized to its box; returns a function that stops it.
export function startWindowScene(canvas: HTMLCanvasElement, opts: { paused?: () => boolean } = {}) {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const box = () => canvas.getBoundingClientRect();
  const scene = new WindowScene(box().width || 1280, box().height || 800);
  const size = () => {
    const b = box();
    if (!b.width || !b.height) return;
    scene.resize(b.width, b.height);
    canvas.width = scene.layout.w;
    canvas.height = scene.layout.h;
  };
  let raf = 0, visible = true, last = 0;
  const draw = (t: number) => g.putImageData(scene.render(t).image(), 0, 0);
  const loop = (t: number) => {
    const paused = opts.paused?.() ?? false;
    scene.stage.paused = paused;
    if (!paused) last = t;
    draw(last);
    raf = visible && !document.hidden ? requestAnimationFrame(loop) : 0;
  };
  const wake = () => {
    if (!raf && visible && !document.hidden && !still) raf = requestAnimationFrame(loop);
  };
  const seen = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    wake();
  });
  const sized = new ResizeObserver(() => {
    size();
    draw(last);
  });
  size();
  draw(0);
  seen.observe(canvas);
  sized.observe(canvas);
  document.addEventListener("visibilitychange", wake);
  wake();
  return () => {
    cancelAnimationFrame(raf);
    seen.disconnect();
    sized.disconnect();
    document.removeEventListener("visibilitychange", wake);
  };
}
