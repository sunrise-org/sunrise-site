// The home page in a Chrome without the GPU or WebGL (--disable-gpu --disable-3d-apis): at first paint the hero's
// title, lead and download links are on the page and fully visible. node scripts/no-gpu.mjs <base url> [screenshot.png]
import { writeFileSync } from "node:fs";
import { launch, open, SIZES, wait } from "./cdp.mjs";

const base = process.argv[2] || "http://127.0.0.1:39801";
const shot = process.argv[3];
const cdp = await launch({ port: 39895, flags: ["--disable-gpu", "--disable-3d-apis", "--disable-software-rasterizer"] });
const problems = [];
for (const path of ["/", "/es"]) {
  // Motion on: with reduced motion the entrance animations are off anyway, and the check would prove nothing.
  await open(cdp, { base, path, size: SIZES.desktop, theme: "dark", motion: "no-preference" });
  await wait(100);
  const { result } = await cdp.send("Runtime.evaluate", {
    returnByValue: true,
    expression: `(() => {
      const gl = (() => { try { return !!document.createElement("canvas").getContext("webgl"); } catch { return false; } })();
      const h1 = document.querySelector("main h1");
      const lead = h1?.nextElementSibling;
      // Visible, and not waiting on an entrance animation that starts it hidden.
      const seen = (el) => !!el && getComputedStyle(el).opacity === "1" && getComputedStyle(el).animationName === "none" && getComputedStyle(el).visibility !== "hidden" && el.getBoundingClientRect().height > 0;
      const links = [...document.querySelectorAll("main a")].filter((a) => a.closest("section") === h1?.closest("section"));
      return { gl, h1: seen(h1) ? h1.textContent.trim() : null, lead: seen(lead), download: links.some((a) => seen(a) && /launcher|github\\.com\\/sunrise-org\\/sunrise-launcher/i.test(a.href + a.textContent)), github: links.some((a) => seen(a) && /github\\.com\\/sunrise-org\\/sunrise$/.test(a.href)) };
    })()`,
  });
  const v = result.value;
  if (v.gl) problems.push(`${path}: WebGL is still on in this Chrome, so the check proves nothing`);
  if (!v.h1) problems.push(`${path}: the hero title isn't visible at first paint`);
  if (!v.lead) problems.push(`${path}: the hero lead isn't visible at first paint`);
  if (!v.download) problems.push(`${path}: no visible launcher download link`);
  if (!v.github) problems.push(`${path}: no visible View on GitHub link`);
  if (shot && path === "/") writeFileSync(shot, Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64"));
}
await cdp.close();
console.log(problems.length ? problems.join("\n") : "no-gpu: the hero's text and links show at first paint without the GPU or WebGL");
process.exit(problems.length ? 1 : 0);
