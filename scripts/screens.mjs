// Screenshots of the main pages, desktop and phone: node scripts/screens.mjs <base url> <out dir> [label]; also lists requests to other hosts.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { launch, open, SIZES, wait } from "./cdp.mjs";

export const PAGES = [
  { name: "home", path: "/" },
  { name: "home-es", path: "/es" },
  { name: "docs-install", path: "/docs/install" },
  { name: "docs-index", path: "/docs" },
  { name: "mods", path: "/mods" },
  { name: "releases", path: "/releases" },
  { name: "development", path: "/development" },
  { name: "download", path: "/download" },
  { name: "perf", path: "/perf" },
  { name: "team", path: "/team" },
  { name: "faq", path: "/faq" },
  { name: "not-found", path: "/no-such-page" },
];

// The hosts a page may load from: its own, and the CDN the live site already uses.
export const ALLOWED_HOSTS = new Set(["cdn.playsunrise.net"]);

if (process.argv[1]?.endsWith("screens.mjs")) {
  const base = process.argv[2] || "http://127.0.0.1:39801";
  const out = process.argv[3] || "screens";
  const label = process.argv[4] || "astro";
  const only = process.env.PAGES?.split(",");
  const cdp = await launch({ port: 39893 });
  const own = new URL(base).host;
  const foreign = new Set();
  cdp.on("Network.requestWillBeSent", ({ request }) => {
    const url = new URL(request.url);
    if (/^(data|blob):/.test(request.url) || url.host === own || ALLOWED_HOSTS.has(url.host)) return;
    foreign.add(`${url.host}${url.pathname}`);
  });
  mkdirSync(out, { recursive: true });
  for (const page of PAGES.filter((p) => !only || only.includes(p.name))) {
    for (const sizeName of ["desktop", "phone"]) {
      const size = SIZES[sizeName];
      await open(cdp, { base, path: page.path, size });
      await wait(400);
      const { cssContentSize } = await cdp.send("Page.getLayoutMetrics");
      const height = Math.min(Math.ceil(cssContentSize.height), 9000);
      const { data } = await cdp.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y: 0, width: size.width, height, scale: 1 } });
      writeFileSync(join(out, `${page.name}-${sizeName}-${label}.png`), Buffer.from(data, "base64"));
    }
  }
  cdp.close();
  console.log(foreign.size ? `requests to other hosts:\n  ${[...foreign].join("\n  ")}` : "no requests to other hosts");
}
