import { sayReply, startWindowScene } from "./window-scene.ts";
import { motionPaused, setMotionPaused, storedMotionPaused } from "../components/motion";
import { roomScene, type RoomKind } from "./room-scene.ts";
import { animatePixels } from "./animate.ts";
import { startCatVisits } from "./cat-visits.ts";
import { dawnCats } from "./dawn-cats.ts";
import { checkRenderer } from "./renderer-check.ts";

// Start the decorative scene without waiting for the React islands to hydrate.
if (storedMotionPaused()) setMotionPaused(true);
// A browser drawing without the GPU keeps the scenes' still frame, as with reduced motion (components/renderer.ts).
checkRenderer();
for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-dawn-cats]")) {
  const render=dawnCats(),context=canvas.getContext("2d");
  if(!context) continue;
  animatePixels(canvas,(time)=>context.putImageData(render(time).image(),0,0),motionPaused,12);
  canvas.dataset.ready="";
}
for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-window-scene]")) {
  startWindowScene(canvas, { paused: motionPaused });
  canvas.dataset.ready = "";
}
for (const canvas of document.querySelectorAll<HTMLCanvasElement>("canvas[data-room-scene]")) {
  const kind = canvas.dataset.roomScene as RoomKind;
  if (!["development", "faq", "lost", "releases"].includes(kind)) continue;
  const scene = roomScene(kind), context = canvas.getContext("2d");
  if (!context) continue;
  const clock = animatePixels(canvas, (time) => context.putImageData(scene.render(time).image(), 0, 0));
  const timers = new Map<HTMLButtonElement, ReturnType<typeof setTimeout>>();
  for (const button of canvas.parentElement!.querySelectorAll<HTMLButtonElement>("[data-room-cat]")) {
    button.addEventListener("click", () => {
      sayReply(button, scene.asleep(Number(button.dataset.roomCat)));
      if (!motionPaused() && !matchMedia("(prefers-reduced-motion: reduce)").matches) scene.react(Number(button.dataset.roomCat), clock.time);
      button.dataset.reacting = "";
      clearTimeout(timers.get(button));
      timers.set(button, setTimeout(() => { delete button.dataset.reacting; timers.delete(button); }, 3600));
    });
  }
  canvas.dataset.ready = "";
}
startCatVisits();

// A saved pause choice also suppresses browser-managed navigation animations.
const holdTransition = (event: Event) => {
  if (motionPaused() || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    (event as Event & {viewTransition?: {skipTransition(): void}}).viewTransition?.skipTransition();
  }
};
window.addEventListener("pageswap", holdTransition);
window.addEventListener("pagereveal", holdTransition);

// The docs sidebar and article only morph between two docs pages; anywhere else they would linger as a ghost box.
const isDocs = (url?: string | null) => {
  try { return url ? /^\/(es\/)?docs(\/|$)/.test(new URL(url, location.href).pathname) : false; } catch { return false; }
};
const unnameDocs = () => {
  for (const el of document.querySelectorAll<HTMLElement>(".docs-page > article, .docs-nav-panel")) el.style.viewTransitionName = "none";
};
type Activation = { activation?: { entry?: { url?: string }; from?: { url?: string } | null } | null };
window.addEventListener("pageswap", (event) => {
  if (!isDocs((event as Event & Activation).activation?.entry?.url)) unnameDocs();
});
window.addEventListener("pagereveal", () => {
  const from = (globalThis as { navigation?: Activation }).navigation?.activation?.from?.url;
  if (!isDocs(from)) unnameDocs();
});
