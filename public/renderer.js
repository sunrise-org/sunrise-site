/* global document, localStorage, sessionStorage */
// Runs before anything is drawn: a browser found drawing without the GPU before (components/renderer.ts) starts with
// the still, lighter page, so the text never waits on an entrance animation.
(function () {
  try {
    var key = "sunrise:renderer";
    if ((sessionStorage.getItem(key) || localStorage.getItem(key)) === "slow") document.documentElement.classList.add("slow-renderer");
  } catch {
    // no storage: art/renderer-check.ts decides once the page has started
  }
})();
