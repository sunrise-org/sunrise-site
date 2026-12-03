// The home page's window on a Sunrise morning: the far town, the window and sill, the cats and the things on the sill.
import { CAT_H, CAT_W, drawCat } from "./cat.ts";
import { Cat, SIAMESE_WAYS, Stage, TABBY_WAYS } from "./cat-actions.ts";
import { BAYER4, clamp, hex, lerp, mix, Pixels, rng, type RGB } from "./core.ts";

import { animatePixels } from "./animate.ts";
import { motionPaused } from "../components/motion.ts";

const SKY = ["#a9bddb", "#bcc8e0", "#d4d2e0", "#ecd6d0", "#f6dcc4", "#fbe6c6"].map(hex);
const SUN = hex("#fff7e2");
const GLOW = hex("#ffe7bd");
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
  const h = phone ? 240 : Math.max(170, Math.round((w * boxH) / boxW));
  if (phone) {
    const wx = 30, ww = w - 44, wh = 166, wy = h - wh - 40, sill = wy + wh;
    return { w, h, wx, wy, ww, wh, sill, sunX: wx + ww * 0.72, sunY: wy + wh * 0.42, horizon: wy + wh * 0.8, curtainX: wx - 26, curtainW: 34, curtainLen: wh + 18, phone };
  }
  const wx = Math.round(w * 0.5), wy = 36, ww = w - wx - 26, wh = 134, sill = wy + wh;
  return { w, h, wx, wy, ww, wh, sill, sunX: wx + ww * 0.74, sunY: wy + wh * 0.46, horizon: wy + wh * 0.8, curtainX: wx - 30, curtainW: 40, curtainLen: wh + 46, phone };
}

// The sky with its sun and glow, drawn once per size.
function paintSky(L: Layout) {
  const px = new Pixels(L.w, L.h);
  const n = SKY.length - 1;
  for (let y = L.wy; y < L.sill; y++) {
    const v = clamp((y - L.wy) / (L.sill - L.wy)) * n, i = Math.min(n - 1, Math.floor(v)), f = v - i;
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

const HAZE = hex("#c3c9de");
const WALLS = ["#ecdcc4", "#e6c58f", "#e8c6b6", "#eedfaa", "#dccfc0", "#cfd8dc", "#d3d8b8", "#e3a97c", "#f1ebe0", "#d9b8c4"].map(hex);
const ROOFS = ["#b4603f", "#a6563a", "#c27650", "#9c5a44", "#8a5a4e", "#c4824e"].map(hex);
const SHUTTERS = ["#5e806c", "#5c7590", "#8a5a4a"].map(hex);
const SLATE = hex("#5c6476");
const CYPRESS = hex("#3f5a4c");

export type Chimney = { x: number; y: number };

// One house: plaster walls, a steep tiled roof with eaves, shuttered windows, sometimes timber framing and a chimney.
function house(px: Pixels, r: () => number, x: number, base: number, scale: number, haze: number, chimneys: Chimney[]) {
  const bw = Math.round((10 + r() * 8) * scale) | 1, bh = Math.round((7 + r() * 6) * scale);
  const top = base - bh, pitch = Math.round(bw * 0.62);
  const veil = (c: RGB) => mix(c, HAZE, haze);
  const near = scale > 0.9;
  // each house its own shade of its colour, and its own wear
  const wall = mix(WALLS[Math.floor(r() * WALLS.length)], r() < 0.5 ? hex("#ffffff") : hex("#6b5446"), r() * 0.12);
  const roof = ROOFS[Math.floor(r() * ROOFS.length)];
  const plinth = mix(wall, hex("#6b5446"), 0.35), quoin = mix(wall, hex("#fff6e6"), 0.4), sunSide = mix(wall, hex("#fff3dc"), 0.45);
  const quoins = near && r() < 0.4, timbered = near && !quoins && r() < 0.3;
  for (let i = 0; i < bw; i++) {
    for (let y = top; y <= base; y++) {
      let c = i >= bw - 2 ? sunSide : wall;
      if (y >= base - 1) c = plinth;
      else if (quoins && (i === 0 || i === bw - 3) && (y - top) % 4 < 2) c = quoin;
      else if (((x + i) * 7 + y * 13) % 23 === 0) c = mix(c, hex("#6b5446"), 0.12);
      px.set(x + i, y, veil(c));
    }
  }
  if (timbered) {
    for (let y = top; y < base; y += 4) px.rect(x, y, bw, 1, veil(hex("#6b4a3a")));
    for (let i = 0; i < bw; i += 4) px.rect(x + i, top, 1, bh, veil(hex("#6b4a3a")));
  }
  // ivy up one corner of some houses
  if (near && r() < 0.25) {
    const ix = r() < 0.5 ? x : x + bw - 3, ih = 3 + Math.floor(r() * (bh - 2));
    for (let y = 0; y < ih; y++) for (let i = 0; i < 3; i++) if (((i + y) * 5) % 7 < 4) px.set(ix + i, base - 1 - y, veil(y % 3 ? hex("#5f7f45") : hex("#86a35a")));
  }
  // the roof: steep, one eave past the walls, tiles in a few shades, a little moss, the sun on its right slope
  const side = r() < 0.55;
  const rise = side ? Math.max(3, Math.round(pitch * 0.55)) : pitch;
  const shades = [roof, mix(roof, hex("#000000"), 0.1), mix(roof, hex("#ffd0a0"), 0.12), mix(roof, hex("#7a8a5a"), 0.18)];
  for (let k = 0; k <= rise; k++) {
    const half = side ? Math.round(bw / 2 + 1 - k * 0.6) : Math.round(((pitch - k) / pitch) * (bw / 2 + 1));
    for (let i = -half; i <= half; i++) {
      const pick = (((x + i) * 31 + (top - k) * 17) >>> 0) % 11;
      let c = shades[pick < 6 ? 0 : pick < 8 ? 1 : pick < 10 ? 2 : 3];
      if (k % 2 === 0 && Math.abs(i) < half) c = mix(c, hex("#000000"), 0.12);
      const lit = side ? k < rise / 2 && i > half - 2 : i > 0;
      px.set(x + Math.floor(bw / 2) + i, top - k, veil(lit ? mix(c, hex("#ffb98a"), 0.28) : c));
    }
  }
  for (let i = -1; i <= bw; i++) px.set(x + i, top, veil(mix(roof, hex("#000000"), 0.3)));
  // windows with light frames and shutters, some warm inside, some with a flower box
  const shutter = SHUTTERS[Math.floor(r() * SHUTTERS.length)];
  const flowers = [hex("#d9566a"), hex("#f2c14e"), hex("#e889b0")][Math.floor(r() * 3)];
  for (let wy = top + 2; wy < base - 2; wy += 4) {
    for (let wx = x + 2; wx < x + bw - 3; wx += 4) {
      if (r() < 0.25) continue;
      px.set(wx, wy, veil(r() < 0.35 ? hex("#ffd99a") : hex("#4a4d62")));
      px.set(wx, wy + 1, veil(hex("#4a4d62")));
      if (near) {
        px.set(wx - 1, wy, veil(shutter)); px.set(wx - 1, wy + 1, veil(shutter)); px.set(wx + 1, wy, veil(shutter)); px.set(wx + 1, wy + 1, veil(shutter));
        if (r() < 0.3) { px.set(wx - 1, wy + 2, veil(flowers)); px.set(wx, wy + 2, veil(hex("#5f7f45"))); px.set(wx + 1, wy + 2, veil(flowers)); }
      }
    }
  }
  // a door on the nearest houses
  if (near && bw > 9) {
    const dx = x + Math.round(bw * (0.3 + r() * 0.3));
    px.rect(dx, base - 4, 2, 3, veil([hex("#6b4a3a"), hex("#4f6a7a"), hex("#7a3e34")][Math.floor(r() * 3)]));
    px.set(dx, base - 5, veil(quoin));
    px.set(dx + 1, base - 5, veil(quoin));
  }
  if (r() < 0.3) {
    const cx = x + Math.round(bw * 0.7), cy = top - Math.round(rise * 0.6);
    px.rect(cx, cy - 3, 2, 4, veil(mix(roof, hex("#000000"), 0.25)));
    px.rect(cx - 1, cy - 4, 4, 1, veil(mix(roof, hex("#000000"), 0.35)));
    if (haze < 0.5) chimneys.push({ x: cx, y: cy - 5 });
  }
  return bw;
}

// Fills each column from a top line down to the window's bottom.
function band(px: Pixels, L: Layout, top: (x: number) => number, color: (x: number, y: number) => RGB) {
  for (let x = L.wx; x < L.wx + L.ww; x++) for (let y = Math.round(top(x)); y < L.sill; y++) px.set(x, y, color(x, y));
}

// A big roof seen from just above: rows of curved clay tiles running down toward the window, an eave at its edge.
function nearRoof(px: Pixels, x0: number, x1: number, y: number, L: Layout) {
  const tile = hex("#b9643f"), shadow = hex("#7e3d2a"), crest = hex("#de8c5e"), sun = hex("#f2a676");
  for (let yy = y; yy < L.sill; yy++) {
    const row = yy - y, course = Math.floor(row / 4), inRow = row % 4, stagger = (course % 2) * 2;
    for (let x = x0; x < x1; x++) {
      const across = (x + stagger) % 4;
      let c = tile;
      if (inRow === 3) c = shadow;
      else if (across === 3) c = mix(tile, shadow, 0.55);
      else if (inRow === 0 && across === 1) c = crest;
      if (x >= x1 - 3 && inRow !== 3) c = mix(c, sun, 0.55);
      px.set(x, yy, c);
    }
  }
  // the ridge capping, lit along its top
  for (let x = x0; x < x1; x++) { px.set(x, y - 1, hex("#a85636")); px.set(x, y - 2, mix(crest, hex("#fff0d8"), 0.35)); }
  for (let yy = y - 2; yy < L.sill; yy++) { px.set(x0, yy, shadow); px.set(x1, yy, mix(sun, hex("#fff0d8"), 0.3)); }
}

// The view: far hills in the haze, a village stepping up a hillside to its church, and the roofs just below us.
function paintTown(L: Layout, seed = 11) {
  const px = new Pixels(L.w, L.h), r = rng(seed), chimneys: Chimney[] = [];
  const { wx, wy, ww, wh } = L;
  const ridge = (y0: number, amp: number, f: number, p: number) => (x: number) => y0 - amp * (0.6 * Math.sin(x * f + p) + 0.4 * Math.sin(x * f * 2.3 + p * 2));
  // two ranges of far hills, bluer and paler with distance
  const far1 = ridge(wy + wh * 0.6, 7, 0.03, 0.4), far2 = ridge(wy + wh * 0.66, 6, 0.045, 2.1);
  band(px, L, far1, () => hex("#b7bfd8"));
  band(px, L, far2, () => hex("#a3aec9"));
  // the village's hill: one broad slope, its crest on the left, where the church stands
  const crest = wx + ww * 0.26;
  const hill = (x: number) => wy + wh * 0.62 + ((x - crest) / ww) ** 2 * wh * 0.22;
  const rows = [
    { dy: 0, scale: 0.55, haze: 0.55 },
    { dy: 6, scale: 0.68, haze: 0.4 },
    { dy: 13, scale: 0.82, haze: 0.25 },
    { dy: 21, scale: 1, haze: 0.1 },
  ];
  const grass = hex("#7f9468"), grassLit = hex("#a9b67a");
  rows.forEach((row, k) => {
    const g = (x: number) => hill(x) + row.dy;
    band(px, L, g, (x, y) => mix(y - g(x) < 2 && x > crest ? grassLit : grass, HAZE, row.haze));
    if (k === 0) {
      // the church on the crest: a nave, a tower and a slate spire
      const cx = Math.round(crest), base = Math.round(g(cx)), veil = (c: RGB) => mix(c, HAZE, 0.35);
      px.rect(cx - 9, base - 6, 9, 7, veil(hex("#e9dcc6")));
      for (let k2 = 0; k2 < 4; k2++) px.rect(cx - 9 + k2, base - 7 - k2, 9 - k2 * 2, 1, veil(hex("#a65a3e")));
      px.rect(cx, base - 18, 5, 19, veil(hex("#efe3cc")));
      px.rect(cx + 3, base - 18, 2, 19, veil(hex("#fff3dc")));
      px.rect(cx + 1, base - 15, 2, 3, veil(hex("#4a4d62")));
      for (let k2 = 0; k2 < 8; k2++) px.rect(cx + Math.floor(k2 / 3), base - 19 - k2, 5 - Math.floor(k2 / 3) * 2, 1, veil(SLATE));
      px.set(cx + 2, base - 28, veil(hex("#e6c27a")));
    }
    let x = wx - 4 + Math.round(r() * 6);
    while (x < wx + ww) {
      if (k === 0 && Math.abs(x - crest) < 14) { x += 18; continue; }
      if (r() < 0.22) {
        // a garden tree between houses
        const rad = Math.round((3 + r() * 2) * row.scale + 1), cy = Math.round(g(x)) - rad;
        for (let y = -rad; y <= rad; y++) for (let i = -rad; i <= rad; i++) if (i * i + y * y <= rad * rad + 1) px.set(x + i, cy + y, mix(i > 0 && y < 0 ? TREE_LIT : TREE, HAZE, row.haze));
        x += rad * 2 + 1;
        continue;
      }
      if (r() < 0.12 && k > 0) {
        const h = Math.round((11 + r() * 5) * row.scale), base = Math.round(g(x));
        for (let j = 0; j < h; j++) { const half = j < 2 || j > h - 3 ? 1 : 2; for (let i = -half; i < half; i++) px.set(x + i, base - h + j, mix(i >= 0 && j < h - 3 ? mix(CYPRESS, TREE_LIT, 0.35) : CYPRESS, HAZE, row.haze)); }
        x += 5;
        continue;
      }
      x += house(px, r, x, Math.round(g(x + 6)) + 1, row.scale, row.haze, chimneys) + 1 + Math.round(r() * 2);
    }
  });
  // the roofs just below the window, the nearest things outside: they hold the view to the ground
  nearRoof(px, wx - 2, Math.round(wx + ww * 0.47), Math.round(wy + wh * 0.84), L);
  nearRoof(px, Math.round(wx + ww * 0.58), wx + ww + 2, Math.round(wy + wh * 0.88), L);
  const cx = Math.round(wx + ww * 0.3), cy = Math.round(wy + wh * 0.84) - 1;
  px.rect(cx, cy - 7, 4, 7, hex("#9a5a44"));
  px.rect(cx + 3, cy - 7, 1, 7, hex("#d4886a"));
  px.rect(cx - 1, cy - 8, 6, 1, hex("#6e3e30"));
  chimneys.push({ x: cx + 1, y: cy - 9 });
  return { px, chimneys };
}

// The room around the window: wall, light on the wall, frame, sill, and the things that don't move.
function paintRoom(L: Layout) {
  const px = new Pixels(L.w, L.h);
  const { wx, wy, ww } = L;
  // a warm plaster wall, a shade lighter toward the window; no floor, so the wall fades into the page below
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) px.set(x, y, mix(WALL, hex("#3a2e30"), clamp(1 - Math.abs(x - wx) / (L.w * 0.6)) * 0.35));
  // the morning light through the panes, falling on the wall to the left in soft bands
  const bands = [mix(WALL, WALL_LIT, 0.55), mix(WALL_LIT, hex("#4a3a37"), 0.35), mix(WALL_LIT, hex("#574440"), 0.6)];
  for (let y = wy + 4; y < L.h; y++) {
    const spread = (y - wy) * 0.85, reach = 54 + spread * 0.6;
    for (let x = Math.round(wx - reach); x < wx; x++) {
      const k = clamp(1 - (wx - x) / reach) * clamp(1.15 - (y - wy) / (L.h - wy));
      const under = y > L.sill ? clamp((wx - x) / 24) : 1;
      if (k * under > 0.12) px.set(x, y, bands[k * under > 0.62 ? 2 : k * under > 0.34 ? 1 : 0]);
    }
  }
  const { wh, sill } = L;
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
  // A potted plant between the cats and the books: stems from the soil, leaves on their ends, one short vine over the sill.
  const pot = bx - 15, STEM = hex("#4f7b36"), LEAF = hex("#6f9b4a"), LEAF_LIT = hex("#9cc766"), LEAF_DARK = hex("#4c7334");
  const leaf = (x: number, y: number, dir: number, lit: boolean) => {
    x = Math.round(x);
    y = Math.round(y);
    px.rect(x - 1, y, 3, 2, lit ? LEAF_LIT : LEAF);
    px.set(x + dir * 2, y, lit ? LEAF_LIT : LEAF);
    px.set(x - dir, y + 1, LEAF_DARK);
    px.set(x + dir, y - 1, lit ? hex("#cde59a") : LEAF_LIT);
  };
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= n; i++) px.set(lerp(x0, x1, i / n), lerp(y0, y1, i / n), STEM);
  };
  const soil = sill - 10;
  const sprigs: [number, number, number][] = [[-5, -13, -1], [-1, -18, -1], [3, -20, 1], [7, -16, 1], [10, -11, 1], [-7, -7, -1]];
  for (const [dx, dy, dir] of sprigs) {
    const ex = pot + 6 + dx, ey = soil + dy;
    line(pot + 6, soil, ex, ey);
    leaf(ex, ey - 1, dir, ex > pot + 6);
    leaf(lerp(pot + 6, ex, 0.55) - dir, lerp(soil, ey, 0.55), -dir, ex > pot + 6);
  }
  px.rect(pot, sill - 9, 12, 9, hex("#c87d55"));
  px.rect(pot + 9, sill - 9, 3, 9, hex("#e9a27a"));
  px.rect(pot + 1, sill - 2, 10, 1, hex("#a9603f"));
  px.rect(pot - 1, sill - 11, 14, 2, hex("#d98e64"));
  px.rect(pot + 10, sill - 11, 3, 2, hex("#f1b48a"));
  // the vine: over the rim, along the pot's side and a little way down the sill's front
  const vine: [number, number][] = [[pot + 12, sill - 10], [pot + 14, sill - 6], [pot + 15, sill - 1], [pot + 15, sill + 3], [pot + 14, sill + 7]];
  for (let i = 1; i < vine.length; i++) line(vine[i - 1][0], vine[i - 1][1], vine[i][0], vine[i][1]);
  leaf(pot + 16, sill - 5, 1, true);
  leaf(pot + 17, sill + 2, 1, false);
  leaf(pot + 13, sill + 6, -1, false);
  return px;
}

// The curtain: gathered at the rod, three broad folds, a weighted hem; only the lower cloth moves.
function paintCurtain(px: Pixels, L: Layout, t: number) {
  const x0 = L.curtainX, w = L.curtainW, top = L.wy - 10, len = L.curtainLen;
  px.rect(x0 - 10, top - 3, w + 24, 2, hex("#6a564c"));
  px.rect(x0 - 12, top - 4, 3, 4, hex("#9a8270"));
  for (let i = 1; i < w; i += 5) px.rect(x0 + i, top - 3, 2, 4, hex("#b39a82"));
  const folds = 3;
  const bands = [LINEN_SHADE, mix(LINEN, LINEN_SHADE, 0.45), LINEN];
  for (let y = 0; y < len; y++) {
    const k = y / len;
    const gather = lerp(0.8, 1, clamp(k * 2.5) ** 0.6);
    const sway = Math.sin(t * 0.5 + k * 2.2) * 1.8 * k * k;
    // Sub-pixel placement: the folds are dithered between their shades and the edges blend, so the cloth glides.
    const width = w * gather, leftF = x0 + (w - width) / 2 + sway;
    for (let x = Math.floor(leftF); x < Math.ceil(leftF + width); x++) {
      const cover = clamp(Math.min(x + 1, leftF + width) - Math.max(x, leftF));
      if (cover <= 0) continue;
      const u = clamp((x + 0.5 - leftF) / width);
      const ridge = Math.cos(u * folds * Math.PI * 2) * 0.5 + 0.5, d = BAYER4[(y & 3) * 4 + (x & 3)] * 0.08 - 0.04;
      let c = bands[ridge + d > 0.72 ? 2 : ridge + d > 0.3 ? 1 : 0];
      if (u > 0.84) c = mix(c, LINEN_LIT, clamp((u - 0.84) / 0.16) * 0.9);
      if (y < 3) c = mix(c, LINEN_SHADE, 0.4);
      px.set(x, top + y, c, cover);
    }
    const left = Math.round(leftF);
    // the hem: each fold hangs a little lower, and the hem is a darker, heavier band
    if (k > 0.94) {
      for (let i = 0; i < Math.round(width); i++) {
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
  private chimneys: Chimney[] = [];
  private room!: Pixels;
  private frame!: Pixels;
  private clouds: Cloud[] = [];
  readonly stage = new Stage();
  readonly cats: Cat[];
  private steam = Array.from({ length: 5 }, (_, i) => i / 5);
  private motes: [number, number, number][] = [];
  private opacity!: Uint8Array;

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
    ({ px: this.town, chimneys: this.chimneys } = paintTown(L));
    this.room = paintRoom(L);
    this.frame = new Pixels(L.w, L.h);
    this.clouds = Array.from({ length: L.phone ? 3 : 5 }, (_, i) => ({
      x: L.wx + r() * L.ww * 1.3, y: L.wy + 6 + i * (L.wh * 0.09) + r() * 4, w: 26 + r() * 30, sp: 0.5 + r() * 0.5,
      lumps: Array.from({ length: 4 }, () => r()),
    }));
    this.motes = Array.from({ length: L.phone ? 8 : 14 }, () => [r(), r(), r()]);
    // Only plaster fades; the curtain, sill and animals keep their full silhouette.
    const left = L.curtainX - 14, bottom = Math.max(L.sill + 10, L.wy - 10 + L.curtainLen + 4);
    this.opacity = new Uint8Array(L.w * L.h);
    for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
      this.opacity[y * L.w + x] = Math.round(255 * Math.min(clamp((x - left + 64) / 64), clamp((y + 1) / 18), clamp((bottom + 24 - y) / 24)));
    }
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
    // Chimney smoke rising slowly and leaning with the morning breeze.
    for (const c of this.chimneys) {
      for (let i = 0; i < 6; i++) {
        const k = (i / 6 + s * 0.05 + c.x * 0.013) % 1;
        px.set(c.x + Math.round(k * 5 + Math.sin(s * 0.8 + i) * 0.8), c.y - k * 14, mix(hex("#f4ece6"), HAZE, k), 0.55 * (1 - k));
      }
    }
    px.over(this.room);
    paintCurtain(px, L, s);
    // The cats sit on the sill itself (their outline's last row on the sill's top edge), each with a soft shadow.
    const spots = [L.wx + Math.round(L.ww * (L.phone ? 0.08 : 0.14)), L.wx + Math.round(L.ww * (L.phone ? 0.38 : 0.42))];
    this.cats.forEach((cat, i) => {
      const pose = cat.pose(t), x = spots[i];
      const from = x + 6, to = x + (pose.crouch > 0.5 ? 38 : 30);
      for (let sx = from; sx < to; sx++) {
        const edge = Math.min(sx - from, to - 1 - sx);
        px.set(sx, L.sill, hex("#2a1d18"), edge < 2 ? 0.25 : 0.5);
        px.set(sx, L.sill + 1, hex("#2a1d18"), edge < 3 ? 0.12 : 0.3);
      }
      drawCat(px, cat.ways.coat, pose, x, L.sill - CAT_H + 2);
    });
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
    for (let i = 0; i < this.opacity.length; i++) px.data[i * 4 + 3] = Math.round(px.data[i * 4 + 3] * this.opacity[i] / 255);
    return px;
  }
}

// The reply under a clicked cat: grumpy about being woken, or just grumpy.
export function sayReply(button: HTMLElement, asleep: boolean) {
  const reply = button.querySelector<HTMLElement>(".cat-reply");
  if (reply) reply.textContent = (asleep ? reply.dataset.asleep : reply.dataset.awake) ?? reply.textContent;
}

// Runs the scene on a canvas sized to its box; returns a function that stops it.
export function startWindowScene(canvas: HTMLCanvasElement, opts: { paused?: () => boolean } = {}) {
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  const box = () => canvas.getBoundingClientRect();
  const scene = new WindowScene(box().width || 1280, box().height || 800);
  const buttons = [...canvas.parentElement!.querySelectorAll<HTMLButtonElement>("[data-window-cat]")];
  const size = () => {
    const b = box(), host = canvas.parentElement!.getBoundingClientRect();
    if (!b.width || !b.height) return;
    const L = layoutFor(b.width, b.height);
    if (canvas.width !== L.w || canvas.height !== L.h) {
      scene.resize(b.width, b.height); canvas.width = L.w; canvas.height = L.h;
    }
    const scale = b.width / L.w;
    buttons.forEach((button, i) => {
      const x = L.wx + Math.round(L.ww * (i === 0 ? (L.phone ? 0.08 : 0.14) : (L.phone ? 0.38 : 0.42)));
      Object.assign(button.style, { left: `${b.left-host.left+x*scale}px`, top: `${b.top-host.top+(L.sill-CAT_H+2)*scale}px`, width: `${CAT_W*scale}px`, height: `${(CAT_H-1)*scale}px` });
    });
  };
  size();
  const clock = animatePixels(canvas, (time) => g.putImageData(scene.render(time).image(), 0, 0), opts.paused, 30, 20);
  const timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();
  const react = (event: Event) => {
    const button = event.currentTarget as HTMLButtonElement, index = Number(button.dataset.windowCat);
    sayReply(button, scene.cats[index].state === "sleep");
    if (!motionPaused() && !matchMedia("(prefers-reduced-motion: reduce)").matches) scene.cats[index].react(clock.time);
    button.dataset.reacting = "";
    clearTimeout(timers.get(button));
    timers.set(button, setTimeout(() => { delete button.dataset.reacting; timers.delete(button); }, 3600));
  };
  buttons.forEach((button) => button.addEventListener("click", react));
  const sized = new ResizeObserver(() => { size(); clock.paint(); });
  sized.observe(canvas);
  sized.observe(canvas.parentElement!);
  return () => {
    clock.stop(); sized.disconnect(); timers.forEach(clearTimeout); timers.clear();
    buttons.forEach((button) => button.removeEventListener("click", react));
  };
}
