/* Welcome page. Door links stay ordinary anchors.
   Transition hook: a later pass can intercept a[data-page-link] here and play
   a curtain, an expanding circle, or a pixel wipe before navigating.
   This round leaves the click alone so the href still works without script. */
(() => {
  "use strict";
  document.querySelectorAll("a[data-page-link]").forEach((link) => {
    link.addEventListener("click", () => {
      /* no-op: the browser follows the href */
    });
  });
})();
