/* Sales page motion. Counts, reveals, charts, and magnetic buttons.
   Reduced motion shows the finished state immediately. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const preview = /(?:^|[?&])passage=preview(?:&|$)/.test(location.search);
  const arriving = (() => {
    if (preview) return true;
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      if (nav && nav.type === "back_forward") return false;
      const handoff = JSON.parse(sessionStorage.getItem("an.passage") || "null");
      return !!(handoff && Date.now() - handoff.at < 12000);
    } catch {
      return false;
    }
  })();
  document.documentElement.classList.add("js");
  if (!reduce && !arriving) {
    document.querySelectorAll("[data-count]").forEach((el) => {
      el.textContent = (el.dataset.prefix || "") + "0" + (el.dataset.suffix || "");
    });
  }

  function countUp(el) {
    const end = Number(el.dataset.count);
    if (!Number.isFinite(end)) return;
    const prefix = el.dataset.prefix || "";
    const suffix = el.dataset.suffix || "";
    if (reduce || arriving) {
      el.textContent = prefix + end + suffix;
      return;
    }
    const delay = Number(el.dataset.delay || 0);
    const start = performance.now() + delay;
    const dur = 2000;
    const tick = (now) => {
      if (now < start) {
        requestAnimationFrame(tick);
        return;
      }
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = prefix + Math.round(end * eased) + suffix;
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function afterPassage(start) {
    const root = document.documentElement;
    const waiting = () =>
      root.classList.contains("passage-pending") ||
      root.classList.contains("passage-arrive") ||
      !!document.getElementById("passage");
    if (!waiting()) {
      start();
      return;
    }
    let started = false;
    const go = () => {
      if (started || waiting()) return;
      started = true;
      start();
    };
    addEventListener("passage:done", go);
    const poll = () => {
      if (started) return;
      if (!waiting()) go();
      else setTimeout(poll, 120);
    };
    setTimeout(poll, 400);
    setTimeout(() => {
      if (!started) {
        started = true;
        start();
      }
    }, 8000);
  }

  const seen = new WeakSet();
  const io = new IntersectionObserver((entries) => {
    let batch = 0;
    entries.forEach((entry) => {
      if (!entry.isIntersecting || seen.has(entry.target)) return;
      seen.add(entry.target);
      entry.target.classList.add("is-in");
      if (entry.target.matches("[data-count]")) {
        entry.target.dataset.delay = String(batch * 90);
        batch += 1;
        countUp(entry.target);
      }
      entry.target.querySelectorAll("[data-count]").forEach((el) => {
        el.dataset.delay = String(batch * 90);
        batch += 1;
        countUp(el);
      });
      if (!arriving && (entry.target.classList.contains("charts") || entry.target.closest(".charts"))) {
        document.querySelectorAll(".bar").forEach((bar) => {
          bar.querySelector("i").style.width = Math.min(100, (Number(bar.style.getPropertyValue("--v")) / 130) * 100) + "%";
        });
        document.querySelectorAll(".turn-row i").forEach((bar) => {
          bar.style.width = Math.min(100, (Number(bar.style.getPropertyValue("--v")) / 140) * 100) + "%";
        });
      }
    });
  }, { threshold: 0.2 });

  afterPassage(() => {
    document.querySelectorAll(".reveal-lines, .result, .charts").forEach((node) => io.observe(node));
  });
  if (reduce || arriving) {
    document.querySelectorAll("[data-count]").forEach(countUp);
    document.querySelectorAll(".bar i").forEach((bar, i) => {
      const v = Number(document.querySelectorAll(".bar")[i].style.getPropertyValue("--v"));
      bar.style.width = Math.min(100, (v / 130) * 100) + "%";
    });
    document.querySelectorAll(".turn-row i").forEach((bar) => {
      const v = Number(bar.style.getPropertyValue("--v"));
      bar.style.width = Math.min(100, (v / 140) * 100) + "%";
    });
    document.querySelectorAll(".reveal-lines, .result, .charts").forEach((node) => node.classList.add("is-in"));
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

  const marquee = document.querySelector(".marquee");
  const track = marquee && marquee.querySelector(".marquee-track");
  if (track) {
    const labels = ["HUGO BOSS", "Ralph Lauren", "Mergify", "York University", "MOCA CRM", "NSBE Hacks"];
    const fillMarquee = () => {
      const ready = track.classList.contains("is-ready") && track.children.length > labels.length;
      if (ready) {
        const setWidth = track.children[labels.length].offsetLeft - track.children[0].offsetLeft;
        const need = Math.max(innerWidth * 2, innerWidth + setWidth);
        if (Math.abs(setWidth - Number(track.dataset.setWidth || 0)) < 0.5 && track.scrollWidth >= need) return;
      }
      track.classList.remove("is-ready");
      track.replaceChildren();
      const addSet = () => {
        labels.forEach((label) => {
          const span = document.createElement("span");
          span.textContent = label;
          track.appendChild(span);
        });
      };
      addSet();
      addSet();
      const setWidth = track.children[labels.length].offsetLeft - track.children[0].offsetLeft;
      const need = Math.max(innerWidth * 2, innerWidth + setWidth);
      while (track.scrollWidth < need) addSet();
      if (track.scrollWidth < innerWidth + setWidth) addSet();
      track.dataset.setWidth = String(setWidth);
      track.style.setProperty("--shift", setWidth + "px");
      track.style.setProperty("--marquee-dur", Math.max(18, setWidth / 36) + "s");
      if (!reduce) track.classList.add("is-ready");
    };
    fillMarquee();
    addEventListener("resize", fillMarquee);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fillMarquee);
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
