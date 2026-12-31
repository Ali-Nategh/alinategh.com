/* sales.js — the sales page: reveal on scroll, count-up figures, the sticky bar, section highlight, copy email.
   Plain browser JavaScript, no build step. Everything still reads correctly if this file never runs. */
(() => {
  "use strict";
  const root = document.documentElement;
  const still = root.classList.contains("no-motion");

  /* count a figure up from zero the first time it is shown */
  function countUp(el) {
    if (el.dataset.done) return;
    el.dataset.done = "1";
    const to = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0);
    if (still || !isFinite(to)) return;
    const dur = to <= 7 ? 700 : 1400, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (to * e).toFixed(dec);
      if (k < 1) requestAnimationFrame(step);
      else el.textContent = to.toFixed(dec);
    };
    el.textContent = (0).toFixed(dec);
    requestAnimationFrame(step);
  }

  /* reveal blocks as they scroll in, and start their figures and bars */
  const shown = (el) => {
    el.classList.add("is-in");
    el.querySelectorAll("[data-count]").forEach(countUp);
  };
  const blocks = document.querySelectorAll(".reveal");
  if (still || !("IntersectionObserver" in window)) {
    blocks.forEach(shown);
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const sibs = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
        const i = Math.max(0, sibs.indexOf(el));
        el.style.transitionDelay = Math.min(i, 5) * 70 + "ms";
        shown(el);
        io.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    blocks.forEach((el) => io.observe(el));
  }

  /* top bar: a rule once the page scrolls, and the section you're in */
  const bar = document.querySelector(".bar");
  const onScroll = () => bar.classList.toggle("is-scrolled", scrollY > 8);
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  const links = [...document.querySelectorAll(".nav a")];
  if ("IntersectionObserver" in window && links.length) {
    const byId = Object.fromEntries(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) links.forEach((a) => a.classList.toggle("is-active", a === byId[en.target.id]));
      });
    }, { rootMargin: "-45% 0px -50% 0px" });
    Object.keys(byId).forEach((id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* copy email */
  const toast = document.querySelector(".toast");
  let tt;
  const say = (msg) => {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(tt);
    tt = setTimeout(() => (toast.hidden = true), 2200);
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    const text = b.dataset.copy;
    try {
      await navigator.clipboard.writeText(text);
      say("Email copied");
    } catch {
      const r = document.createRange(), sel = getSelection();
      const tmp = Object.assign(document.createElement("span"), { textContent: text });
      document.body.appendChild(tmp); r.selectNodeContents(tmp); sel.removeAllRanges(); sel.addRange(r);
      try { document.execCommand("copy"); say("Email copied"); } catch { say(text); }
      sel.removeAllRanges(); tmp.remove();
    }
  });
})();
