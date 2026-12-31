/* Sales page motion. Counts, reveals, charts, and magnetic buttons.
   Reduced motion shows the finished state immediately. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");
  if (!reduce) {
    document.querySelectorAll("[data-count]").forEach((el) => {
      el.textContent = (el.dataset.prefix || "") + "0" + (el.dataset.suffix || "");
    });
  }

  function countUp(el) {
    const end = Number(el.dataset.count);
    if (!Number.isFinite(end)) return;
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    if (reduce) {
      el.textContent = prefix + end + suffix;
      return;
    }
    const start = performance.now();
    const dur = 900;
    const tick = (now) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(end * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const seen = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting || seen.has(entry.target)) return;
      seen.add(entry.target);
      entry.target.classList.add("is-in");
      if (entry.target.matches("[data-count]")) countUp(entry.target);
      entry.target.querySelectorAll("[data-count]").forEach(countUp);
      if (entry.target.classList.contains("charts") || entry.target.closest(".charts")) {
        document.querySelectorAll(".bar").forEach((bar) => {
          bar.querySelector("i").style.width = Math.min(100, (Number(bar.style.getPropertyValue("--v")) / 130) * 100) + "%";
        });
        document.querySelectorAll(".turn-row i").forEach((bar) => {
          bar.style.width = Math.min(100, (Number(bar.style.getPropertyValue("--v")) / 140) * 100) + "%";
        });
      }
    });
  }, { threshold: 0.2 });

  document.querySelectorAll(".reveal-lines, .result, .charts").forEach((node) => io.observe(node));
  if (reduce) {
    document.querySelectorAll("[data-count]").forEach(countUp);
    document.querySelectorAll(".bar i").forEach((bar, i) => {
      const v = Number(document.querySelectorAll(".bar")[i].style.getPropertyValue("--v"));
      bar.style.width = Math.min(100, (v / 130) * 100) + "%";
    });
    document.querySelectorAll(".turn-row i").forEach((bar) => {
      const v = Number(bar.style.getPropertyValue("--v"));
      bar.style.width = Math.min(100, (v / 140) * 100) + "%";
    });
  }

  const timeline = document.querySelector(".timeline");
  if (timeline && !reduce) {
    timeline.style.setProperty("--draw", "0");
    const draw = () => {
      const rect = timeline.getBoundingClientRect();
      const vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh - rect.top) / (rect.height + vh * 0.2)));
      timeline.style.setProperty("--draw", String(p));
    };
    addEventListener("scroll", draw, { passive: true });
    draw();
  }

  if (!reduce && matchMedia("(pointer: fine)").matches) {
    document.querySelectorAll(".magnetic").forEach((btn) => {
      btn.addEventListener("pointermove", (event) => {
        const r = btn.getBoundingClientRect();
        const x = (event.clientX - r.left - r.width / 2) * 0.18;
        const y = (event.clientY - r.top - r.height / 2) * 0.18;
        btn.style.transform = "translate(" + x + "px," + y + "px)";
      });
      btn.addEventListener("pointerleave", () => { btn.style.transform = ""; });
    });
  }
})();
