/* Sales page behaviour. Cross-page links stay ordinary anchors so a later
   transition can hook in one place: see the comment on bindPageLinks. */
(() => {
  "use strict";

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");

  /* Transition hook.
     Links marked data-page-link currently navigate normally. A later pass can
     intercept the click here, play a curtain, a circle expanding from the
     clicked control, or a pixel wipe, then assign location.href. Keep the
     href on the anchor so the page still works with JavaScript off. */
  function bindPageLinks() {
    document.querySelectorAll("a[data-page-link]").forEach((link) => {
      link.addEventListener("click", () => {
        /* no-op this round: the browser follows the href */
      });
    });
  }

  function reveal() {
    const nodes = [...document.querySelectorAll(".reveal")];
    if (reduce || !("IntersectionObserver" in window)) {
      nodes.forEach((node) => node.classList.add("is-in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -8% 0px" },
    );
    nodes.forEach((node) => io.observe(node));
  }

  bindPageLinks();
  reveal();
})();
