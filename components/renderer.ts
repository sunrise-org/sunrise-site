// A browser that draws without the GPU (Chrome with "Use graphics acceleration" off, a software WebGL, or frames that
// stay slow) gets <html class="slow-renderer">: the text shows at once, the scenes keep their still frame and the
// effects a software compositor redraws every frame are dropped (styles/globals.css), as with reduced motion.
// public/renderer.js sets the class before the first paint from an earlier verdict; art/renderer-check.ts finds it.
import { MOTION_KEY } from "./motion.ts";

export const RENDERER_KEY = "sunrise:renderer";
export const SLOW_CLASS = "slow-renderer";
// Set only by public/renderer.js, before the first paint, from an earlier "fast" verdict: the entrance animations need it.
export const FAST_CLASS = "fast-renderer";

export type Verdict = "slow" | "fast";

export const slowRenderer = () => globalThis.document?.documentElement?.classList.contains(SLOW_CLASS) ?? false;

// What art/webgl-probe.ts saw in a worker: whether workers have WebGL at all, and the renderer of a context made with
// failIfMajorPerformanceCaveat (null: refused) and of one made without it.
export type WebGLProbe = { api: boolean; strict: string | null; loose: string | null };

const SOFTWARE = /swiftshader|llvmpipe|softpipe|lavapipe|software|basic render/i;

// Slow only on positive evidence: a software renderer's name. A refused context alone proves nothing (WebGL off by a
// privacy setting, extension or policy, a WebGL-only driver blocklist, a lost context), so with no renderer at all, or
// no WebGL in workers, this is null and the frame times decide.
export function webglVerdict(probe: WebGLProbe): Verdict | null {
  if (!probe.api) return null;
  const seen = [probe.strict, probe.loose].filter((name): name is string => name !== null);
  if (seen.some((name) => SOFTWARE.test(name))) return "slow";
  return seen.length ? "fast" : null;
}

// Frame times after the page has loaded: slow when most frames take longer than a 22fps frame. The median keeps one
// long task (an island hydrating, an image decoding) from deciding it.
export const FRAME_SAMPLES = 30;
export function framesVerdict(deltas: number[]): Verdict | null {
  if (deltas.length < FRAME_SAMPLES) return null;
  const sorted = [...deltas].sort((a, b) => a - b);
  return sorted[sorted.length >> 1] > 45 ? "slow" : "fast";
}

// Marks the page slow from now on. The WebGL verdict is a fact about this browser and is kept (re-checked once per
// tab session); one from frame times holds for this tab session only.
export function markSlowRenderer(keep: "browser" | "session") {
  try {
    sessionStorage.setItem(RENDERER_KEY, "slow");
    if (keep === "browser") localStorage.setItem(RENDERER_KEY, "slow");
  } catch {}
  if (slowRenderer()) return;
  document.documentElement.classList.remove(FAST_CLASS);
  document.documentElement.classList.add(SLOW_CLASS);
  // The canvas clocks, the cat visitors and the pointer light listen for motion changes.
  window.dispatchEvent(new Event(MOTION_KEY));
}

// A fast WebGL verdict is stored for the next page; a page already drawn slow stays so, since dropping the class
// now would replay its entrance animations.
export function markFastRenderer() {
  try {
    sessionStorage.setItem(RENDERER_KEY, "fast");
    localStorage.setItem(RENDERER_KEY, "fast");
  } catch {}
}

// WebGL couldn't tell on this browser: each page of the session leaves it to the frame times instead of probing again.
export function markUnknownRenderer() {
  try {
    sessionStorage.setItem(RENDERER_KEY, "unknown");
  } catch {}
}

export function storedVerdict(): { session: string | null } {
  try {
    return { session: sessionStorage.getItem(RENDERER_KEY) };
  } catch {
    return { session: null };
  }
}
