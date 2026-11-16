/* global document, localStorage */
// Runs before the header is drawn: shows the Releases count this browser hasn't seen, so it never flickers in.
(function () {
  try {
    var ids = (document.currentScript.getAttribute("data-ids") || "").split(",").filter(Boolean);
    var seen = (localStorage.getItem("horizon:seen-releases") || "").split(",");
    var n = ids.filter(function (id) { return seen.indexOf(id) < 0; }).length;
    if (n > 0) {
      document.documentElement.setAttribute("data-unseen", n > 9 ? "9+" : String(n));
      document.documentElement.style.setProperty("--unseen", String(Math.min(n, 9)));
    }
  } catch {
    // no storage: no badge
  }
})();
