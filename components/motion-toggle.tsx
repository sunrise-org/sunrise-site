"use client";

import { useEffect, useSyncExternalStore } from "react";
import { motionPaused, onMotionChange, setMotionPaused, storedMotionPaused } from "@/components/motion";

// The footer's switch to hold every animation on the site still; the choice stays on this browser.
export function MotionToggle({ pause, play, className }: { pause: string; play: string; className?: string }) {
  const paused = useSyncExternalStore(onMotionChange, motionPaused, () => false);
  useEffect(() => {
    if (storedMotionPaused()) setMotionPaused(true);
  }, []);
  return (
    <button type="button" aria-pressed={paused} onClick={() => setMotionPaused(!paused)} className={className}>
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden fill="currentColor">
        {paused ? <path d="M4 2.5v11l9-5.5z" /> : <path d="M3.5 2.5h3v11h-3zm6 0h3v11h-3z" />}
      </svg>
      {paused ? play : pause}
    </button>
  );
}
