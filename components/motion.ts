// The visitor's "pause animations" choice: <html data-motion="paused">, kept in localStorage on this browser only.
export const MOTION_KEY = "sunrise:motion";

export const motionPaused = () => document.documentElement.dataset.motion === "paused";

export function setMotionPaused(paused: boolean) {
  if (paused) document.documentElement.dataset.motion = "paused";
  else delete document.documentElement.dataset.motion;
  window.dispatchEvent(new Event(MOTION_KEY));
  try {
    if (paused) localStorage.setItem(MOTION_KEY, "paused");
    else localStorage.removeItem(MOTION_KEY);
  } catch {}
}

export function storedMotionPaused() {
  try {
    return localStorage.getItem(MOTION_KEY) === "paused";
  } catch {
    return false;
  }
}

export function onMotionChange(listener: () => void) {
  window.addEventListener(MOTION_KEY, listener);
  return () => window.removeEventListener(MOTION_KEY, listener);
}
