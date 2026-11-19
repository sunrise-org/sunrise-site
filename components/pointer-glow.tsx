"use client";

import { motionPaused } from "@/components/motion";
import { slowRenderer } from "@/components/renderer";
import { useEffect } from "react";

// One listener for the whole site: it tells the card under the pointer where the pointer is (--mx, --my), and the
// card's hover style draws a soft light there (.glass-panel in app/globals.css). Touch and pens are left alone.
export function PointerGlow() {
  useEffect(() => {
    if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0, latest: PointerEvent | null = null;
    const paint = () => {
      frame = 0;
      const event = latest;
      if (!event || motionPaused() || slowRenderer()) return;
      if (event.pointerType !== "mouse") return;
      const card = (event.target as Element | null)?.closest?.<HTMLElement>(".glass-panel.soft-press");
      if (!card) return;
      const box = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${event.clientX - box.left}px`);
      card.style.setProperty("--my", `${event.clientY - box.top}px`);
    };
    const move = (event: PointerEvent) => { latest = event; if (!frame) frame = requestAnimationFrame(paint); };
    document.addEventListener("pointermove", move, { passive: true });
    return () => { cancelAnimationFrame(frame); document.removeEventListener("pointermove", move); };
  }, []);
  return null;
}
