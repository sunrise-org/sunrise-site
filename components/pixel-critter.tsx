"use client";

import { useEffect, useRef } from "react";
import { CRITTER_SIZE, startCritter, type CritterKind } from "@/art/critter.ts";
import { motionPaused } from "@/components/motion";

// A small animal from the site's pixel art, standing on whatever line the page puts under it (art/critter.ts).
export function PixelCritter({ kind, scale = 3, seed, start, className }: { kind: CritterKind; scale?: number; seed?: number; start?: "sit" | "loaf" | "sleep"; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return startCritter(ref.current, kind, { paused: motionPaused, seed, start });
  }, [kind, seed, start]);
  const [w, h] = CRITTER_SIZE[kind];
  return <canvas ref={ref} aria-hidden width={w} height={h} style={{ width: w * scale, height: h * scale }} className={`pointer-events-none [image-rendering:pixelated] ${className ?? ""}`} />;
}
