import { MOTION_KEY, motionPaused } from "../components/motion.ts";
import { slowRenderer } from "../components/renderer.ts";

// Pixel art needs 24fps on desktop and 12fps on phones (the main window runs faster); inactive scenes schedule no frames.
export function animatePixels(canvas: HTMLCanvasElement, draw: (time: number) => void, paused = motionPaused, maxFps = 24, compactFps = 12) {
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 48rem)");
  let raf = 0, visible = false, clock = 0, previous = 0, painted = 0;
  const running = () => visible && !document.hidden && !motion.matches && !paused() && !slowRenderer();
  const tick = (now: number) => {
    if (!running()) { sync(); return; }
    if (previous) clock += Math.min(now - previous, 100);
    previous = now;
    const interval = 1000 / (compact.matches ? Math.min(maxFps, compactFps) : maxFps);
    if (now - painted >= interval) { draw(clock); painted = now - (now - painted) % interval; }
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    if (!running()) { cancelAnimationFrame(raf); raf = 0; previous = 0; }
    else if (!raf) raf = requestAnimationFrame(tick);
  };
  const seen = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
  draw(0);
  seen.observe(canvas);
  document.addEventListener("visibilitychange", sync);
  window.addEventListener(MOTION_KEY, sync);
  motion.addEventListener("change", sync);
  return {
    get time() { return clock; },
    paint() { draw(clock); },
    stop() {
      cancelAnimationFrame(raf);
      seen.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener(MOTION_KEY, sync);
      motion.removeEventListener("change", sync);
    },
  };
}
