// Headless Chromium over the DevTools protocol for screens.mjs and axe.mjs (as frontend/panel/scripts/cdp.mjs); no third-party code is fetched.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// `flags`: more Chromium switches, e.g. scripts/no-gpu.mjs's --disable-3d-apis.
export async function launch({ port = 39890, chrome = process.env.CHROME || "/usr/bin/chromium", flags = [] } = {}) {
  const profile = mkdtempSync(join(tmpdir(), "site-cdp-"));
  const proc = spawn(chrome, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "--disable-gpu", ...flags, "about:blank"], { stdio: "ignore" });
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try {
      targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    } catch {
      await wait(200);
    }
  }
  if (!targets) throw new Error("chromium didn't start");
  const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r, { once: true }));
  let seq = 0;
  const waiting = new Map();
  const listeners = new Map();
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    if (m.id && waiting.has(m.id)) {
      waiting.get(m.id)(m);
      waiting.delete(m.id);
    } else if (m.method) for (const f of listeners.get(m.method) ?? []) f(m.params);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      seq += 1;
      waiting.set(seq, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
  const on = (method, f) => listeners.set(method, [...(listeners.get(method) ?? []), f]);
  // Resolves once the page has loaded and the network has been quiet for idleMs, so loaders and fonts have settled.
  const settle = async (idleMs = 500, maxMs = 8000) => {
    const start = Date.now();
    let inflight = 0;
    let last = Date.now();
    const bump = (d) => () => {
      inflight += d;
      last = Date.now();
    };
    on("Network.requestWillBeSent", bump(1));
    on("Network.loadingFinished", bump(-1));
    on("Network.loadingFailed", bump(-1));
    while (Date.now() - start < maxMs && (inflight > 0 || Date.now() - last < idleMs)) await wait(50);
    listeners.delete("Network.requestWillBeSent");
    listeners.delete("Network.loadingFinished");
    listeners.delete("Network.loadingFailed");
  };
  const close = () => {
    ws.close();
    proc.kill();
    // Chromium may still be writing its profile as it exits; a leftover temp directory isn't worth failing the run over.
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {}
  };
  await send("Page.enable");
  await send("Network.enable");
  await send("Runtime.enable");
  await send("Log.enable");
  return { send, on, settle, close };
}

export const SIZES = {
  desktop: { name: "desktop", width: 1440, height: 900, mobile: false },
  rail: { name: "rail", width: 900, height: 900, mobile: false },
  phone: { name: "phone", width: 390, height: 844, mobile: true },
};

export async function open(cdp, { base, path, size, theme = "dark", motion = "reduce" }) {
  await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: motion }] });
  await cdp.send("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: size.mobile ? 2 : 1, mobile: size.mobile });
  const done = cdp.settle(800, 15000);
  await cdp.send("Page.navigate", { url: `${base}${path}` });
  await done;
  await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });
}
