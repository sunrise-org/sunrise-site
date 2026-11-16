"use client";

import { useEffect, useRef } from "react";
import { startWindowScene } from "@/art/window-scene.ts";
import { motionPaused } from "@/components/motion";

// The home hero's window (art/window-scene.ts): a still picture first, then the live scene drawn over it.
export function WindowScene({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return startWindowScene(ref.current, { paused: motionPaused });
  }, []);
  return (
    <div aria-hidden className={`pointer-events-none overflow-hidden ${className ?? ""}`}>
      <picture>
        <source media="(max-aspect-ratio: 23/20)" srcSet="/art/window-phone.png" />
        <img src="/art/window-desktop.png" alt="" className="absolute inset-0 h-full w-full object-cover object-right [image-rendering:pixelated]" />
      </picture>
      <canvas ref={ref} className="absolute inset-0 h-full w-full [image-rendering:pixelated]" />
    </div>
  );
}
