/* INK — removes the legacy Sakura / falling-petal animation from Buy pages.
   Works even if the petals are created at runtime by buy.js / fx.js / motion.js:
   it deletes matching elements now and whenever they are added later. */
(function () {
  "use strict";
  var NAME_RE = /(sakura|petal|blossom|cherry-?blossom)/i;

  function isPetal(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "HTML" || tag === "BODY" || tag === "MAIN" || tag === "SCRIPT" || tag === "STYLE") return false;
    var name = (typeof el.className === "string" ? el.className : (el.getAttribute && el.getAttribute("class")) || "") + " " + (el.id || "");
    if (/stash|drawer|checkout/i.test(name)) return false; // never touch the Stash UI
    if (NAME_RE.test(name)) return true;
    if (el.hasAttribute("data-petal") || el.hasAttribute("data-sakura")) return true;
    // Full-screen decorative canvases that ignore the pointer = particle effects.
    if (tag === "CANVAS" && !el.closest("#hero-3d")) {
      var cs = getComputedStyle(el);
      if ((cs.position === "fixed" || cs.position === "absolute") && cs.pointerEvents === "none") return true;
    }
    return false;
  }

  function sweep(root) {
    if (!root || !root.querySelectorAll) return;
    if (isPetal(root)) { root.remove(); return; }
    var nodes = root.querySelectorAll("[class*='sakura' i],[class*='petal' i],[class*='blossom' i],[id*='sakura' i],[id*='petal' i],[data-petal],[data-sakura],canvas");
    for (var i = 0; i < nodes.length; i++) if (isPetal(nodes[i])) nodes[i].remove();
  }

  function init() {
    sweep(document.body);
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var added = list[i].addedNodes;
        for (var j = 0; j < added.length; j++) if (added[j].nodeType === 1) sweep(added[j]);
      }
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.body) init();
  else document.addEventListener("DOMContentLoaded", init, { once: true });
})();
