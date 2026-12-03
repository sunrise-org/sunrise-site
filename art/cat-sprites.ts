import { CAT_W, CAT_H, drawCat, SIT, type Coat } from "./cat.ts";
import { Pixels } from "./core.ts";

export function catSprites(coat: Coat, kind: "walk" | "peek" | "hang") {
  const frames = kind === "hang" ? 1 : 8, width = kind === "peek" ? 24 : CAT_W, height = kind === "peek" ? 24 : CAT_H;
  const sheet = new Pixels(width * frames, height);
  for (let i = 0; i < frames; i++) {
    const phase = i / 8 * Math.PI * 2;
    const pose = kind === "walk"
      ? { ...SIT, walk: phase, tailCurl: 0.6, tailSway: Math.sin(phase) * 0.25 }
      : { ...SIT, turn: 1, eyes: i === 6 ? 0 : 1, tilt: Math.sin(phase) * 0.08, paw: kind === "hang" ? 1 : 0 };
    if (kind !== "peek") drawCat(sheet, coat, pose, i * width, 0);
    else {
      const cat = new Pixels(CAT_W, CAT_H);
      drawCat(cat, coat, pose, 0, 0);
      for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
        const at = (y * CAT_W + x + 17) * 4;
        if (cat.data[at + 3]) sheet.set(i * 24 + x, y, [cat.data[at], cat.data[at + 1], cat.data[at + 2]]);
      }
      for (const x of [5, 16]) { sheet.rect(i * 24 + x, 21, 5, 3, coat.outline); sheet.rect(i * 24 + x + 1, 21, 3, 2, coat.mark); }
    }
  }
  return sheet;
}
