import assert from "node:assert/strict";
import { test } from "node:test";
import { FRAME_SAMPLES, framesVerdict, webglVerdict } from "./renderer.ts";

test("a refused or software WebGL context means the page is drawn without the GPU", () => {
  // Chrome with "Use graphics acceleration" off: no context at all.
  assert.equal(webglVerdict({ api: true, strict: null, loose: null }), "slow");
  // A software context the browser still hands out when the caveat isn't asked for.
  assert.equal(webglVerdict({ api: true, strict: null, loose: "Google SwiftShader" }), "slow");
  assert.equal(webglVerdict({ api: true, strict: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)", loose: null }), "slow");
  assert.equal(webglVerdict({ api: true, strict: "llvmpipe (LLVM 19.1.7, 256 bits)", loose: null }), "slow");
  assert.equal(webglVerdict({ api: true, strict: "ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)", loose: null }), "slow");
  assert.equal(webglVerdict({ api: true, strict: "ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 3070 Laptop GPU/PCIe/SSE2, OpenGL ES 3.2)", loose: null }), "fast");
  assert.equal(webglVerdict({ api: true, strict: "Apple GPU", loose: null }), "fast");
  // No WebGL in workers on this browser: the frame times decide.
  assert.equal(webglVerdict({ api: false, strict: null, loose: null }), null);
});

test("frame times decide only on a full sample, and one long frame doesn't", () => {
  const frames = (ms: number, n = FRAME_SAMPLES) => Array.from({ length: n }, () => ms);
  assert.equal(framesVerdict(frames(100, FRAME_SAMPLES - 1)), null);
  assert.equal(framesVerdict(frames(16.7)), "fast");
  assert.equal(framesVerdict(frames(33.3)), "fast");
  assert.equal(framesVerdict([...frames(16.7, FRAME_SAMPLES - 3), 900, 600, 400]), "fast");
  assert.equal(framesVerdict(frames(50)), "slow");
  assert.equal(framesVerdict(frames(120)), "slow");
});
