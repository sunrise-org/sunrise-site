import { MOTION_KEY, motionPaused } from "../components/motion.ts";
import { slowRenderer } from "../components/renderer.ts";

const BALLOON_KEY = "sunrise:balloon-visit";
type Visit = "peek" | "walk" | "balloon";

// Visits use tiny sprite sheets and compositor transforms, with only one visitor active.
export function startCatVisits() {
  const layer = document.getElementById("cat-visitors");
  if (!layer || !Element.prototype.animate) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const targets = [...document.querySelectorAll<HTMLElement>("[data-cat-visit]")];
  const played = new WeakSet<Element>(), pending = new Set<HTMLElement>();
  let active: { anchor: HTMLElement; node: HTMLElement; animations: Animation[]; finish: () => void } | null = null;
  let balloonSeen = false;
  try { balloonSeen = sessionStorage.getItem(BALLOON_KEY) === "1"; } catch {}
  const blocked = () => motion.matches || motionPaused() || slowRenderer() || document.hidden;
  const visible = (node: HTMLElement) => {
    const b = node.getBoundingClientRect();
    if (node.dataset.catVisit !== "balloon") return b.top >= 88 && b.top < innerHeight - 48;
    return Math.min(b.bottom, innerHeight) - Math.max(b.top, 88) > Math.min(b.height, innerHeight) * 0.25;
  };
  const announce = () => { const status = layer.querySelector('[role="status"]'); if (status) status.textContent = layer.dataset.reply ?? ""; };

  const play = async (anchor: HTMLElement, kind: Visit) => {
    if (kind === "balloon" && balloonSeen) return;
    const coat = kind === "peek" ? "siamese" : "tabby", spriteKind = kind === "balloon" ? "hang" : kind;
    const source = `/art/cat-${coat}-${spriteKind}.png`;
    const image = new Image(); image.src = source;
    try { await image.decode(); } catch { return; }
    if (active || blocked() || !visible(anchor)) return;
    played.add(anchor);
    const node = document.createElement("div");
    node.className = `cat-visitor cat-visitor--${kind}`;
    node.dataset.catVisitor = kind;
    const button = document.createElement("button");
    button.type = "button"; button.className = "cat-visitor-button";
    if (kind !== "balloon") button.style.transform = kind === "peek" ? "translateY(50px)" : "translate(12px, 56px)";
    button.setAttribute("aria-label", layer.dataset.pet ?? "");
    const sprite = document.createElement("span");
    sprite.className = `cat-sprite cat-sprite--${spriteKind}`;
    sprite.style.backgroundImage = `url("${source}")`;
    sprite.setAttribute("aria-hidden", "true");
    button.append(sprite); node.append(button);
    let finished = false;
    const record = { anchor, node, animations: [] as Animation[], finish: () => {
      if (finished) return; finished = true;
      record.animations.forEach((a) => a.cancel()); node.remove();
      if (active === record) active = null;
      next();
    } };
    active = record;
    const animate = (element: HTMLElement, frames: Keyframe[], duration: number, easing = "ease-in-out") => {
      const animation = element.animate(frames, { duration, fill: "both", easing });
      record.animations.push(animation); return animation;
    };
    if (kind === "balloon") {
      balloonSeen = true;
      try { sessionStorage.setItem(BALLOON_KEY, "1"); } catch {}
      layer.append(node);
      button.setAttribute("aria-label", layer.dataset.pop ?? "");
      button.classList.add("cat-balloon-button");
      const balloon = document.createElement("span"); balloon.className = "cat-balloon"; balloon.setAttribute("aria-hidden", "true"); button.append(balloon);
      const string = document.createElement("span"); string.className = "cat-balloon-string"; string.setAttribute("aria-hidden", "true"); node.append(string);
      const flight = animate(node, [{ transform: "translateY(170px) rotate(-3deg)" }, { transform: `translateY(-${innerHeight + 180}px) rotate(4deg)` }], 9000);
      let popped = false;
      button.addEventListener("focus", () => { if (!popped) flight.pause(); });
      button.addEventListener("blur", () => { if (!popped && !blocked()) flight.play(); });
      button.addEventListener("click", async () => {
        if (popped) return; popped = true;
        const transform = getComputedStyle(node).transform;
        const from = new DOMMatrix(transform === "none" ? undefined : transform).m42;
        flight.cancel(); node.dataset.popped = ""; announce();
        // With the balloon gone, the cat drops straight off the bottom of the screen, faster as it goes.
        const drop = 220 - from;
        const fall = animate(node, [{ transform }, { transform: "translateY(220px) rotate(16deg)" }], Math.round(Math.sqrt(drop) * 42), "cubic-bezier(0.5, 0, 0.9, 0.5)");
        try { await fall.finished; } catch {}
        record.finish();
      });
      flight.finished.then(() => record.finish()).catch(() => { if (!popped) record.finish(); });
    } else {
      anchor.append(node);
      const end = Math.max(12, anchor.clientWidth - 84), duration = (end - 12) / 37.5 * 1000 + 1200;
      const movement = kind === "peek"
        ? animate(button, [{ transform: "translateY(50px)", offset: 0 }, { transform: "translateY(0)", offset: 0.2 }, { transform: "translateY(0)", offset: 0.8 }, { transform: "translateY(50px)", offset: 1 }], 4000)
        : animate(button, [
          { transform: "translate(12px, 56px)", offset: 0, easing: "ease-out" },
          { transform: "translate(12px, 0)", offset: 600 / duration },
          { transform: `translate(${end}px, 0)`, offset: 1 - 600 / duration, easing: "ease-in" },
          { transform: `translate(${end}px, 56px)`, offset: 1 },
        ], duration, "linear");
      let petted = false;
      button.addEventListener("focus", sync);
      button.addEventListener("blur", sync);
      button.addEventListener("click", async () => {
        if (petted) return; petted = true;
        announce(); node.dataset.petted = "";
        if (kind === "walk") {
          // The walker loses its footing: a little hop, then a tumble off the card and down out of sight.
          const box = sprite.getBoundingClientRect(), layerBox = layer.getBoundingClientRect();
          movement.cancel();
          const faller = document.createElement("div");
          faller.className = "cat-visitor cat-visitor--fall";
          Object.assign(faller.style, { left: `${box.left - layerBox.left}px`, top: `${box.top - layerBox.top}px` });
          const falling = sprite.cloneNode() as HTMLElement;
          falling.style.animation = "none";
          faller.append(falling); layer.append(faller); node.style.visibility = "hidden";
          const drop = innerHeight - box.top + 80;
          const tumble = animate(faller, [
            { transform: "translate(0, 0) rotate(0deg)", easing: "ease-out" },
            { transform: "translate(8px, -16px) rotate(-10deg)", offset: 0.16, easing: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
            { transform: `translate(26px, ${drop}px) rotate(80deg)` },
          ], Math.round(380 + Math.sqrt(drop) * 34));
          try { await tumble.finished; } catch {}
          faller.remove();
          record.finish();
          return;
        }
        const transform = getComputedStyle(button).transform;
        movement.cancel();
        const duck = animate(button, [{transform}, {transform:"translateY(50px)"}], 220);
        try { await duck.finished; } catch {}
        record.finish();
      });
      movement.finished.then(() => record.finish()).catch(() => { if (!petted) record.finish(); });
    }
    sync();
  };

  function next() {
    if (active || blocked()) return;
    for (const anchor of pending) {
      pending.delete(anchor);
      if (!visible(anchor) || played.has(anchor) || (anchor.dataset.catVisit === "balloon" && balloonSeen)) continue;
      void play(anchor, anchor.dataset.catVisit as Visit); break;
    }
  }
  function sync() {
    if (motion.matches) { pending.clear(); active?.finish(); return; }
    if (active) {
      const hold = blocked() || (active.node.contains(document.activeElement) && document.activeElement?.matches(":focus-visible") && !active.node.hasAttribute("data-petted") && !active.node.hasAttribute("data-popped"));
      active.node.dataset.hold = String(hold);
      for (const animation of active.animations) {
        if (animation.playState === "finished" || animation.playState === "idle") continue;
        if (hold) animation.pause(); else animation.play();
      }
      if (active.node.dataset.catVisitor !== "balloon" && !visible(active.anchor)) active.finish();
    }
    next();
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const anchor = entry.target as HTMLElement;
      if (entry.isIntersecting && !played.has(anchor)) pending.add(anchor);
      else if (!entry.isIntersecting) pending.delete(anchor);
    }
    sync();
  }, { threshold: 0.25 });
  targets.forEach((target) => observer.observe(target));
  window.addEventListener(MOTION_KEY, sync);
  document.addEventListener("visibilitychange", sync);
  motion.addEventListener("change", sync);
  return () => { observer.disconnect(); pending.clear(); active?.finish(); window.removeEventListener(MOTION_KEY, sync); document.removeEventListener("visibilitychange", sync); motion.removeEventListener("change", sync); };
}
