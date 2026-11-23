/* global document, localStorage, sessionStorage */
// Runs before anything is drawn: a browser found drawing without the GPU before (components/renderer.ts) starts with
// the still, lighter page; one found drawing with it gets the entrance animations. Without a verdict (a first visit,
// no storage, WebGL off) the page has neither, so the text never waits on an animation.
(function () {
  try {
    var key = "sunrise:renderer";
    var verdict = sessionStorage.getItem(key) || localStorage.getItem(key);
    if (verdict === "slow") document.documentElement.classList.add("slow-renderer");
    // Only a browser already found drawing with the GPU gets the entrance animations (styles/globals.css).
    else if (verdict === "fast") document.documentElement.classList.add("fast-renderer");
  } catch {
    // no storage: art/renderer-check.ts decides once the page has started
  }
})();
