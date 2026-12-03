// Runs in a worker (art/renderer-check.ts): makes a WebGL context there, so the page never waits while the browser
// starts or refuses one, and reports which renderer it got.
const renderer = (gl: WebGLRenderingContext | null) => {
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? "");
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return name;
};

const context = (strict: boolean) => {
  try {
    return new OffscreenCanvas(1, 1).getContext("webgl", { failIfMajorPerformanceCaveat: strict }) as WebGLRenderingContext | null;
  } catch {
    return null;
  }
};

// Browsers without WebGL in workers don't expose the interface there at all; Chrome without the GPU still does.
const api = typeof OffscreenCanvas !== "undefined" && typeof WebGLRenderingContext !== "undefined";
const strict = api ? renderer(context(true)) : null;
postMessage({ api, strict, loose: api && strict === null ? renderer(context(false)) : strict });
