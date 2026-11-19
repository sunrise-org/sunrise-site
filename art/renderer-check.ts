import { framesVerdict, markFastRenderer, markSlowRenderer, markUnknownRenderer, slowRenderer, storedVerdict, webglVerdict, type WebGLProbe } from "../components/renderer.ts";

// Finds a browser drawing without the GPU (components/renderer.ts). Once per tab session a worker asks for a WebGL
// context that refuses software rendering. Only where that can't tell (no WebGL in workers) do the frame times after
// load decide, so a page with hardware WebGL always keeps its look, however busy the machine is.
export function checkRenderer() {
  const { session } = storedVerdict();
  if (session === "slow") {
    if (!slowRenderer()) markSlowRenderer("session");
  } else if (session === "unknown") {
    afterLoad(sampleFrames);
  } else if (session !== "fast") {
    probeWebGL();
  }
}

const afterLoad = (run: () => void) => {
  if (document.readyState === "complete") run();
  else window.addEventListener("load", run, { once: true });
};

function probeWebGL() {
  const unknown = () => { markUnknownRenderer(); afterLoad(sampleFrames); };
  let worker: Worker;
  try {
    worker = new Worker(new URL("./webgl-probe.ts", import.meta.url), { type: "module" });
  } catch {
    unknown();
    return;
  }
  let settled = false;
  const settle = (verdict: "slow" | "fast" | null) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    worker.terminate();
    if (verdict === "slow") markSlowRenderer("browser");
    else if (verdict === "fast") markFastRenderer();
    else unknown();
  };
  const timeout = setTimeout(() => settle(null), 10_000);
  worker.addEventListener("error", () => settle(null));
  worker.addEventListener("message", (event: MessageEvent<WebGLProbe>) => settle(webglVerdict(event.data)));
}

function sampleFrames() {
  const deltas: number[] = [];
  let last = 0;
  const frame = (now: number) => {
    if (slowRenderer()) return;
    // A hidden tab gets no frames; sample again once it's back.
    if (document.hidden) {
      deltas.length = 0;
      last = 0;
      document.addEventListener("visibilitychange", () => requestAnimationFrame(frame), { once: true });
      return;
    }
    if (last) deltas.push(now - last);
    last = now;
    const verdict = framesVerdict(deltas);
    if (verdict === "slow") markSlowRenderer("session");
    else if (verdict === null) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
