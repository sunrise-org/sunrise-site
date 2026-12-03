// Development only (`npx vite art/preview`): the cats on a sill, or ?film for every action as a strip of frames.
import { CAT_H, CAT_W, drawCat, type Pose, SIAMESE, SIT, TABBY } from "../cat.ts";
import { ACTIONS, Cat, SIAMESE_WAYS, Stage, TABBY_WAYS } from "../cat-actions.ts";
import { clamp, lerp, Pixels, rng, smooth } from "../core.ts";
import { startWindowScene, WindowScene } from "../window-scene.ts";

const app = document.getElementById("app")!;
const params = new URLSearchParams(location.search);

function canvasOf(px: Pixels, scale: number) {
  const c = document.createElement("canvas");
  c.width = px.w;
  c.height = px.h;
  c.style.width = `${px.w * scale}px`;
  c.style.height = `${px.h * scale}px`;
  c.getContext("2d")!.putImageData(px.image(), 0, 0);
  return c;
}

if (params.has("scene")) {
  const [w, h] = (params.get("scene") || "1280x800").split("x").map(Number);
  const c = document.createElement("canvas");
  c.style.width = `${w}px`;
  c.style.height = `${h}px`;
  c.style.imageRendering = "pixelated";
  document.body.style.padding = "0";
  app.append(c);
  if (params.has("t")) {
    const scene = new WindowScene(w, h);
    c.width = scene.layout.w;
    c.height = scene.layout.h;
    c.getContext("2d")!.putImageData(scene.render(Number(params.get("t"))).image(), 0, 0);
  } else startWindowScene(c);
} else if (params.has("film")) {
  const FRAMES = 9;
  for (const coat of [SIAMESE, TABBY]) {
    for (const a of ACTIONS) {
      if (a.name === "blink" || a.name === "ear flick") continue;
      const end = a.keys[a.keys.length - 1].at;
      const h = document.createElement("h2");
      h.textContent = `${coat.name} · ${a.name} (${a.from}${a.to ? " → " + a.to : ""}, ${end} ms)`;
      const row = document.createElement("div");
      row.className = "row";
      app.append(h, row);
      for (let f = 0; f < FRAMES; f++) {
        const t = (end * f) / (FRAMES - 1);
        let i = 0;
        while (i < a.keys.length - 2 && t > a.keys[i + 1].at) i++;
        const ka = a.keys[i], kb = a.keys[i + 1];
        const k = smooth(clamp((t - ka.at) / (kb.at - ka.at || 1)));
        const rest: Pose = { ...SIT, ...(a.from === "sit" ? {} : { crouch: 1, tailWrap: 1, tailCurl: 0 }), ...(a.from === "sleep" ? { eyes: 0, headY: 3.5, headX: -2, tilt: 0.45, turn: 0.35, earNear: 0.4 } : {}) };
        const pa = { ...rest, ...ka.pose }, pb = { ...rest, ...kb.pose };
        const pose = { ...rest };
        for (const key of Object.keys(pose) as (keyof Pose)[]) pose[key] = lerp(pa[key], pb[key], k);
        const px = new Pixels(CAT_W, CAT_H);
        drawCat(px, coat, pose, 0, 0);
        const cell = document.createElement("div");
        cell.className = "cell";
        const label = document.createElement("span");
        label.textContent = `${Math.round(t)} ms`;
        cell.append(canvasOf(px, 4), label);
        row.append(cell);
      }
    }
  }
} else {
  const W = 120, H = 44, SCALE = 7;
  const stage = new Stage();
  const r = rng(7);
  const cats = [new Cat(SIAMESE_WAYS, stage, r, "sit"), new Cat(TABBY_WAYS, stage, r, "loaf")];
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  c.style.width = `${W * SCALE}px`;
  c.style.height = `${H * SCALE}px`;
  const info = document.createElement("p");
  app.append(c, info);
  const g = c.getContext("2d")!;
  const frame = (now: number) => {
    const px = new Pixels(W, H);
    px.rect(0, 0, W, H, [52, 40, 46]);
    px.rect(0, 38, W, 6, [74, 54, 52]);
    px.rect(0, 38, W, 1, [255, 170, 120]);
    drawCat(px, cats[0].ways.coat, cats[0].pose(now), 6, 3);
    drawCat(px, cats[1].ways.coat, cats[1].pose(now), 64, 3);
    g.putImageData(px.image(), 0, 0);
    info.textContent = cats.map((k) => `${k.ways.coat.name}: ${k.doing}`).join("   ·   ");
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
