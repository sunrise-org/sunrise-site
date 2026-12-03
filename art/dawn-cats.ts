import { backPoser, drawCatBack } from "./cat-back.ts";
import { SIAMESE, TABBY } from "./cat.ts";
import { Pixels } from "./core.ts";

// The pair in the background meadow, seen from behind, watching the sunrise on their left.
export function dawnCats() {
  const frame = new Pixels(100, 40);
  const cats = [
    { coat: SIAMESE, pose: backPoser(41, 1), x: 4 },
    { coat: TABBY, pose: backPoser(42, 1.3), x: 50 },
  ];
  return (time: number) => {
    frame.clear();
    for (const cat of cats) drawCatBack(frame, cat.coat, cat.pose(time), cat.x, 0);
    return frame;
  };
}
