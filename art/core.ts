// Shared pieces of the site's pixel art: colours, a seeded random source and a tiny drawing surface.

export type RGB = readonly [number, number, number];

export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const css = (c: RGB, alpha = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// Ease in and out, so a pose arrives and leaves softly instead of snapping.
export const smooth = (t: number) => t * t * (3 - 2 * t);

export const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// Pixels written straight into ImageData, so one frame is one putImageData.
export class Pixels {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray<ArrayBuffer>;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(new ArrayBuffer(w * h * 4));
  }
  clear() {
    this.data.fill(0);
  }
  set(x: number, y: number, c: RGB, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const o = (y * this.w + x) * 4;
    if (a >= 1) {
      this.data[o] = c[0];
      this.data[o + 1] = c[1];
      this.data[o + 2] = c[2];
      this.data[o + 3] = 255;
      return;
    }
    const k = a, base = this.data[o + 3] / 255;
    this.data[o] = this.data[o] * (1 - k) + c[0] * k;
    this.data[o + 1] = this.data[o + 1] * (1 - k) + c[1] * k;
    this.data[o + 2] = this.data[o + 2] * (1 - k) + c[2] * k;
    this.data[o + 3] = Math.round((base + (1 - base) * k) * 255);
  }
  erase(x: number, y: number, w: number, h: number) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) this.data.fill(0, (j * this.w + Math.max(0, x)) * 4, (j * this.w + Math.min(this.w, x + w)) * 4);
  }
  // Copies another surface's opaque pixels over this one.
  over(src: Pixels) {
    const d = this.data, s = src.data;
    for (let o = 0; o < s.length; o += 4) if (s[o + 3]) { d[o] = s[o]; d[o + 1] = s[o + 1]; d[o + 2] = s[o + 2]; d[o + 3] = 255; }
  }
  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c, a);
  }
  image() {
    return new ImageData(this.data, this.w, this.h);
  }
}
