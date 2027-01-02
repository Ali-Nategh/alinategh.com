/* readbar.js — the developer site's reading progress: a thin bar at the top of the screen with one part per
   section, each filling as that section is read (the sales page fills its manual nav the same way). */
(() => {
  "use strict";
  const bar = document.createElement("div");
  bar.className = "read-bar-top"; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  let secs = [], parts = [], raf = 0;
  function build() {
    secs = [...document.querySelectorAll("main section.sec[id]:not(.is-off)")];
    if (secs.length === parts.length) return;
    bar.innerHTML = secs.map(() => "<i></i>").join("");
    parts = [...bar.children];
  }
  function update() {
    raf = 0; build();
    const y = scrollY, maxY = Math.max(1, document.documentElement.scrollHeight - innerHeight), f = Math.min(1, y / maxY);
    const line = y + innerHeight * (0.5 + 0.5 * f);
    secs.forEach((s, i) => {
      const r = s.getBoundingClientRect(), top = r.top + y;
      const p = Math.max(0, Math.min(1, (line - top) / Math.max(1, r.height)));
      parts[i].style.setProperty("--p", p.toFixed(3));
    });
    bar.classList.toggle("is-on", y > innerHeight * 0.35);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(update); };
  addEventListener("scroll", ask, { passive: true }); addEventListener("resize", ask);
  if ("ResizeObserver" in window) new ResizeObserver(ask).observe(document.body);
  ask();
})();
