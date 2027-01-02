/* Page passages for alinategh.com.
   Plain links still work if this script never runs. A click on a[data-page-link]
   plays the matching exit, stores the handoff in sessionStorage, then navigates.
   The destination reads that handoff and plays the second half. Back/forward
   clears any leftover overlay and does not replay a broken state. */
(() => {
  "use strict";

  const KEY = "an.passage";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const page = document.documentElement.dataset.page || "";
  const IVORY = "#f3eee6";
  const CREAM = "#fff8ea";

  function readHandoff() {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || Date.now() - data.at > 12000) {
        sessionStorage.removeItem(KEY);
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  function writeHandoff(kind, color, extra) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ kind, color, at: Date.now(), ...(extra || {}) }));
    } catch {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ kind, color, at: Date.now() }));
      } catch {}
    }
  }

  function coverColor(kind, stored) {
    if (stored) return stored;
    if (kind === "door-sales" || kind === "pixel") return IVORY;
    if (kind === "power") return "#05070d";
    return "#0a1124";
  }

  function releasePendingCover() {
    document.documentElement.classList.remove("passage-pending");
  }

  function viewSize() {
    const vv = window.visualViewport;
    const w = Math.max(innerWidth, document.documentElement.clientWidth || 0, vv ? Math.ceil(vv.width) : 0);
    const h = Math.max(innerHeight, document.documentElement.clientHeight || 0, vv ? Math.ceil(vv.height) : 0);
    return { w, h };
  }

  function releaseChrome() {
    try { sessionStorage.removeItem(KEY); } catch {}
    document.documentElement.classList.remove("passage-pending", "passage-arrive", "passage-freeze");
    document.documentElement.removeAttribute("data-passage");
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
    document.getElementById("passage")?.remove();
    document.querySelectorAll(".door-ghost").forEach((node) => node.remove());
    document.body.classList.remove("is-leaving", "passage-preview-front");
    document.querySelectorAll(".doors .door").forEach((door) => {
      door.style.flex = "";
      door.style.width = "";
      door.style.height = "";
      door.style.transition = "";
      door.style.visibility = "";
    });
  }

  function resetChrome() {
    releaseChrome();
    document.querySelectorAll(".passage-frame").forEach((node) => node.remove());
    previewCache.clear();
  }

  function clearHandoff() {
    releaseChrome();
  }

  function settleArrival() {
    document.documentElement.classList.add("passage-settled");
    const vh = innerHeight;
    document.querySelectorAll(".reveal-lines").forEach((node) => {
      const rect = node.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < vh) node.classList.add("is-in");
    });
    scrollTo(0, 0);
  }

  function doorHandoff(handoff) {
    return !!(handoff && (handoff.kind === "door-sales" || handoff.kind === "door-dev"));
  }

  function enableDoorViewTransition() {
    const existing = document.getElementById("passage-door-vt");
    if (existing) existing.remove();
  }

  function matchHandoff(handoff) {
    if (!handoff) return false;
    if (doorHandoff(handoff)) return true;
    if (handoff.kind === "pixel") return true;
    if (handoff.kind === "power" && handoff.revealed) return true;
    return false;
  }

  function skipViewTransition(event) {
    if (!event.viewTransition) return;
    const handoff = readHandoff();
    if (
      handoff ||
      document.documentElement.classList.contains("passage-pending") ||
      document.querySelector(".passage-frame.is-live")
    ) {
      event.viewTransition.skipTransition();
    }
  }
  addEventListener("pageswap", skipViewTransition);
  addEventListener("pagereveal", skipViewTransition);

  function overlay(color) {
    let root = document.getElementById("passage");
    if (!root) {
      root = document.createElement("div");
      root.id = "passage";
      root.setAttribute("role", "presentation");
      document.body.appendChild(root);
    }
    if (!root.querySelector("canvas")) {
      const canvas = document.createElement("canvas");
      const skip = document.createElement("p");
      skip.className = "passage-skip";
      skip.textContent = "Skip";
      root.append(canvas, skip);
    }
    root.style.background = color || "transparent";
    const skip = root.querySelector(".passage-skip");
    if (skip) {
      skip.style.color = skipInk(color || root.style.background);
      if (!skip.style.opacity) skip.style.opacity = "0.8";
    }
    return root;
  }

  function skipInk(color) {
    const hex = String(color || "").trim();
    let r, g, b;
    const m = /^#([0-9a-f]{6})$/i.exec(hex);
    if (m) {
      const n = parseInt(m[1], 16);
      r = (n >> 16) & 255;
      g = (n >> 8) & 255;
      b = n & 255;
    } else {
      const rgb = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(document.body).backgroundColor || "");
      if (!rgb) return IVORY;
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    }
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum > 0.62 ? "#1c1712" : IVORY;
  }

  function fadeSkip(root, t) {
    const skip = root && root.querySelector(".passage-skip");
    if (!skip) return;
    const fade = t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) / 0.38);
    skip.style.opacity = String(0.8 * fade);
  }

  function fit(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const { w, h } = viewSize();
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const g = canvas.getContext("2d", { alpha: true });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    return { g, w, h, dpr };
  }

  function fitCss(canvas) {
    const { w, h } = viewSize();
    canvas.width = w;
    canvas.height = h;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const g = canvas.getContext("2d", { alpha: true });
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    return { g, w, h, dpr: 1 };
  }

  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }
  function clamp01(t) {
    return t < 0 ? 0 : t > 1 ? 1 : t;
  }

  function wait(ms, signal) {
    return new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
    });
  }

  function nextFrames(count) {
    return new Promise((resolve) => {
      const step = () => {
        if (count <= 0) resolve();
        else {
          count -= 1;
          requestAnimationFrame(step);
        }
      };
      requestAnimationFrame(step);
    });
  }

  function skippable(root) {
    const ac = new AbortController();
    const armedAt = performance.now() + 280;
    const stop = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "click" && performance.now() < armedAt) return;
      ac.abort();
    };
    root.addEventListener("click", stop);
    addEventListener("keydown", stop);
    ac.signal.addEventListener("abort", () => {
      root.removeEventListener("click", stop);
      removeEventListener("keydown", stop);
    }, { once: true });
    return ac;
  }

  function crossfade(color, ms) {
    const root = overlay(color);
    const { g, w, h } = fit(root.querySelector("canvas"));
    const ac = skippable(root);
    const start = performance.now();
    return new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / ms);
        g.clearRect(0, 0, w, h);
        g.globalAlpha = easeOut(t);
        g.fillStyle = color;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
        fadeSkip(root, t);
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  function cellNoise(x, y) {
    let n = Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }


  // Sampled from Inter Bold $ at 900px, cleaned onto a 71×146 grid.
  // The vertical stem stays continuous through both bowls and past the top and bottom.
  const DOLLAR_MASK = [
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000111111111111110000000000000000000000000000",
    "00000000000000000000000000111111111111111111111000000000000000000000000",
    "00000000000000000000000111111111111111111111111111000000000000000000000",
    "00000000000000000000111111111111111111111111111111110000000000000000000",
    "00000000000000000001111111111111111111111111111111111100000000000000000",
    "00000000000000000111111111111111111111111111111111111111000000000000000",
    "00000000000000001111111111111111111111111111111111111111100000000000000",
    "00000000000000111111111111111111111111111111111111111111110000000000000",
    "00000000000001111111111111111111111111111111111111111111111000000000000",
    "00000000000011111111111111111111111111111111111111111111111100000000000",
    "00000000000111111111111111111111111111111111111111111111111110000000000",
    "00000000001111111111111111111111111111111111111111111111111111000000000",
    "00000000011111111111111111111111111111111111111111111111111111100000000",
    "00000000011111111111111111111111111111111111111111111111111111110000000",
    "00000000111111111111111111111111111111111111111111111111111111110000000",
    "00000001111111111111111111111111111111111111111111111111111111111000000",
    "00000001111111111111111111111111111111111111111111111111111111111100000",
    "00000011111111111111111111111111111111111111111111111111111111111100000",
    "00000011111111111111111111111111111111111111111111111111111111111110000",
    "00000111111111111111111111111111111111111111111111111111111111111110000",
    "00000111111111111111111111111111111111110111111111111111111111111110000",
    "00001111111111111111111111111000111111110000111111111111111111111111000",
    "00001111111111111111111111100000111111110000001111111111111111111111000",
    "00001111111111111111111111000000111111110000000111111111111111111111000",
    "00001111111111111111111110000000111111110000000011111111111111111111100",
    "00011111111111111111111100000000111111110000000001111111111111111111100",
    "00011111111111111111111000000000111111110000000001111111111111111111100",
    "00011111111111111111111000000000111111110000000000111111111111111111100",
    "00011111111111111111110000000000111111110000000000111111111111111111110",
    "00011111111111111111110000000000111111110000000000011111111111111111110",
    "00111111111111111111110000000000111111110000000000011111111111111111110",
    "00111111111111111111110000000000111111110000000000011111111111111111110",
    "00111111111111111111110000000000111111110000000000001111111111111111110",
    "00111111111111111111110000000000111111110000000000001111111111111111110",
    "00111111111111111111110000000000111111110000000000000000000000000000000",
    "00111111111111111111110000000000111111110000000000000000000000000000000",
    "00111111111111111111110000000000111111110000000000000000000000000000000",
    "00111111111111111111110000000000111111110000000000000000000000000000000",
    "00111111111111111111111000000000111111110000000000000000000000000000000",
    "00011111111111111111111000000000111111110000000000000000000000000000000",
    "00011111111111111111111100000000111111110000000000000000000000000000000",
    "00011111111111111111111110000000111111110000000000000000000000000000000",
    "00011111111111111111111111000000111111110000000000000000000000000000000",
    "00011111111111111111111111100000111111110000000000000000000000000000000",
    "00001111111111111111111111111000111111110000000000000000000000000000000",
    "00001111111111111111111111111100111111110000000000000000000000000000000",
    "00001111111111111111111111111111111111110000000000000000000000000000000",
    "00000111111111111111111111111111111111110000000000000000000000000000000",
    "00000111111111111111111111111111111111110000000000000000000000000000000",
    "00000111111111111111111111111111111111111100000000000000000000000000000",
    "00000011111111111111111111111111111111111111110000000000000000000000000",
    "00000011111111111111111111111111111111111111111110000000000000000000000",
    "00000001111111111111111111111111111111111111111111100000000000000000000",
    "00000000111111111111111111111111111111111111111111111000000000000000000",
    "00000000011111111111111111111111111111111111111111111110000000000000000",
    "00000000011111111111111111111111111111111111111111111111000000000000000",
    "00000000001111111111111111111111111111111111111111111111110000000000000",
    "00000000000111111111111111111111111111111111111111111111111000000000000",
    "00000000000001111111111111111111111111111111111111111111111110000000000",
    "00000000000000111111111111111111111111111111111111111111111111000000000",
    "00000000000000011111111111111111111111111111111111111111111111000000000",
    "00000000000000000111111111111111111111111111111111111111111111100000000",
    "00000000000000000011111111111111111111111111111111111111111111110000000",
    "00000000000000000000111111111111111111111111111111111111111111111000000",
    "00000000000000000000000111111111111111111111111111111111111111111100000",
    "00000000000000000000000001111111111111111111111111111111111111111100000",
    "00000000000000000000000000001111111111111111111111111111111111111110000",
    "00000000000000000000000000000000111111111111111111111111111111111111000",
    "00000000000000000000000000000000111111111111111111111111111111111111000",
    "00000000000000000000000000000000111111111111111111111111111111111111100",
    "00000000000000000000000000000000111111110111111111111111111111111111100",
    "00000000000000000000000000000000111111110001111111111111111111111111100",
    "00000000000000000000000000000000111111110000011111111111111111111111110",
    "00000000000000000000000000000000111111110000000111111111111111111111110",
    "00000000000000000000000000000000111111110000000011111111111111111111110",
    "00000000000000000000000000000000111111110000000001111111111111111111110",
    "00000000000000000000000000000000111111110000000000111111111111111111111",
    "00000000000000000000000000000000111111110000000000011111111111111111111",
    "00000000000000000000000000000000111111110000000000011111111111111111111",
    "00000000000000000000000000000000111111110000000000001111111111111111111",
    "00000000000000000000000000000000111111110000000000001111111111111111111",
    "11111111111111111100000000000000111111110000000000001111111111111111111",
    "11111111111111111100000000000000111111110000000000001111111111111111111",
    "11111111111111111100000000000000111111110000000000001111111111111111111",
    "11111111111111111110000000000000111111110000000000001111111111111111111",
    "11111111111111111110000000000000111111110000000000001111111111111111111",
    "11111111111111111110000000000000111111110000000000001111111111111111111",
    "11111111111111111110000000000000111111110000000000001111111111111111111",
    "01111111111111111111000000000000111111110000000000001111111111111111111",
    "01111111111111111111000000000000111111110000000000011111111111111111111",
    "01111111111111111111100000000000111111110000000000011111111111111111111",
    "01111111111111111111110000000000111111110000000000111111111111111111110",
    "01111111111111111111110000000000111111110000000001111111111111111111110",
    "00111111111111111111111000000000111111110000000001111111111111111111110",
    "00111111111111111111111100000000111111110000000111111111111111111111110",
    "00111111111111111111111111000000111111110000001111111111111111111111110",
    "00111111111111111111111111110000111111110000111111111111111111111111100",
    "00011111111111111111111111111110111111110111111111111111111111111111100",
    "00011111111111111111111111111111111111111111111111111111111111111111100",
    "00001111111111111111111111111111111111111111111111111111111111111111000",
    "00001111111111111111111111111111111111111111111111111111111111111111000",
    "00000111111111111111111111111111111111111111111111111111111111111110000",
    "00000111111111111111111111111111111111111111111111111111111111111110000",
    "00000011111111111111111111111111111111111111111111111111111111111100000",
    "00000001111111111111111111111111111111111111111111111111111111111000000",
    "00000001111111111111111111111111111111111111111111111111111111111000000",
    "00000000111111111111111111111111111111111111111111111111111111110000000",
    "00000000011111111111111111111111111111111111111111111111111111100000000",
    "00000000001111111111111111111111111111111111111111111111111111000000000",
    "00000000000111111111111111111111111111111111111111111111111110000000000",
    "00000000000011111111111111111111111111111111111111111111111100000000000",
    "00000000000001111111111111111111111111111111111111111111111000000000000",
    "00000000000000011111111111111111111111111111111111111111100000000000000",
    "00000000000000000111111111111111111111111111111111111111000000000000000",
    "00000000000000000011111111111111111111111111111111111100000000000000000",
    "00000000000000000000011111111111111111111111111111110000000000000000000",
    "00000000000000000000000011111111111111111111111110000000000000000000000",
    "00000000000000000000000000001111111111111111100000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
    "00000000000000000000000000000000111111110000000000000000000000000000000",
  ];


  function buildDollar(cell) {
    const rows = DOLLAR_MASK.length;
    const cols = DOLLAR_MASK[0].length;
    const bits = new Uint8Array(cols * rows);
    const pixels = [];
    const cx = (cols - 1) / 2;
    const cy = (rows - 1) / 2;
    let maxDist = 1;
    for (let y = 0; y < rows; y++) {
      const row = DOLLAR_MASK[y];
      for (let x = 0; x < cols; x++) {
        const on = row.charCodeAt(x) === 49 ? 1 : 0;
        bits[y * cols + x] = on;
        if (!on) continue;
        const dist = Math.hypot(x - cx, y - cy);
        if (dist > maxDist) maxDist = dist;
        pixels.push({ x, y, dist });
      }
    }
    pixels.sort((a, b) => a.dist - b.dist);
    const canvas = document.createElement("canvas");
    canvas.width = cols * cell;
    canvas.height = rows * cell;
    const g = canvas.getContext("2d", { alpha: true });
    g.clearRect(0, 0, canvas.width, canvas.height);
    return { cols, rows, cell, canvas, g, pixels, maxDist, drawn: 0 };
  }

  const DOLLAR_IVORY = "#f4efe6";
  const DOLLAR_BRICK = "#8c2f2a";

  function paintDollarBuild(glyph, build, ink) {
    const target = Math.floor(clamp01(build) * glyph.pixels.length);
    if (glyph.ink !== ink || target < glyph.drawn) {
      glyph.g.clearRect(0, 0, glyph.canvas.width, glyph.canvas.height);
      glyph.drawn = 0;
      glyph.glow = null;
      glyph.ink = ink;
    }
    const cell = glyph.cell;
    glyph.g.fillStyle = ink;
    while (glyph.drawn < target) {
      const p = glyph.pixels[glyph.drawn++];
      glyph.g.fillRect(p.x * cell, p.y * cell, cell, cell);
    }
  }

  function glowDollar(glyph) {
    if (glyph.glow) return glyph.glow;
    const pad = 18;
    const canvas = document.createElement("canvas");
    canvas.width = glyph.canvas.width + pad * 2;
    canvas.height = glyph.canvas.height + pad * 2;
    const g = canvas.getContext("2d", { alpha: true });
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.shadowColor = glyph.ink === DOLLAR_BRICK ? "rgba(140, 47, 42, 0.28)" : "rgba(244, 239, 230, 0.42)";
    g.shadowBlur = 10;
    g.drawImage(glyph.canvas, pad, pad);
    g.shadowBlur = 0;
    g.imageSmoothingEnabled = false;
    g.drawImage(glyph.canvas, pad, pad);
    glyph.glow = canvas;
    glyph.glowPad = pad;
    return canvas;
  }

  function drawDollar(g, w, h, glyph, alpha, build, ink, pixelate) {
    if (alpha <= 0.01) return;
    const color = ink || DOLLAR_IVORY;
    paintDollarBuild(glyph, build, color);
    if (build < 0.999) glyph.glow = null;
    const cell = glyph.cell;
    const ox = Math.round((w - glyph.canvas.width) / 2);
    const oy = Math.round((h - glyph.canvas.height) / 2);
    g.save();
    g.globalAlpha = alpha;
    g.imageSmoothingEnabled = false;
    if (build >= 0.999 && pixelate <= 0.02) {
      const glow = glowDollar(glyph);
      g.globalAlpha = alpha * 0.42;
      g.drawImage(glow, ox - glyph.glowPad, oy - glyph.glowPad);
      g.globalAlpha = alpha;
    }
    const drop = pixelate > 0.02 ? pixelate : 0;
    if (!drop) {
      g.drawImage(glyph.canvas, ox, oy);
      g.restore();
      return;
    }
    g.fillStyle = color;
    const limit = Math.floor(clamp01(build) * glyph.pixels.length);
    for (let i = 0; i < limit; i++) {
      const p = glyph.pixels[i];
      if (cellNoise(p.x, p.y) < drop) continue;
      const scatter = drop * cell * 2.4;
      g.fillRect(
        ox + p.x * cell + (cellNoise(p.x, p.y + 9) - 0.5) * scatter,
        oy + p.y * cell + (cellNoise(p.x + 4, p.y) - 0.5) * scatter,
        cell,
        cell
      );
    }
    g.restore();
  }

  function dollarCell(w, h) {
    return Math.min(w, h) < 360 ? 1 : 2;
  }

  function tileCell() {
    return Math.min(innerWidth, innerHeight) < 700 ? 12 : 10;
  }

  function makeLayer(w, h, dpr) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext("2d", { alpha: true });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    return { canvas, g };
  }

  function paintBackgroundImage(g, el, r) {
    const bg = getComputedStyle(el).backgroundImage;
    if (!bg || bg === "none") return;
    const radial = bg.match(/radial-gradient\((.*)\)/);
    if (radial) {
      const colors = radial[1].match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g) || [];
      if (colors.length >= 2) {
        const rg = g.createRadialGradient(r.left + r.width * 0.5, r.top, 0, r.left + r.width * 0.5, r.top, Math.max(r.width, r.height) * 0.72);
        colors.forEach((c, i) => rg.addColorStop(i / (colors.length - 1), c));
        g.fillStyle = rg;
        g.fillRect(r.left, r.top, r.width, r.height);
      }
      return;
    }
    const grad = parseGradient(bg);
    if (!grad) return;
    const rad = (grad.angle - 90) * Math.PI / 180;
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    const len = Math.abs(r.width * Math.cos(rad)) + Math.abs(r.height * Math.sin(rad));
    const lg = g.createLinearGradient(
      cx - Math.cos(rad) * len / 2,
      cy - Math.sin(rad) * len / 2,
      cx + Math.cos(rad) * len / 2,
      cy + Math.sin(rad) * len / 2
    );
    grad.cols.forEach((c, i) => lg.addColorStop(i / (grad.cols.length - 1), c));
    g.fillStyle = lg;
    g.fillRect(r.left, r.top, r.width, r.height);
  }

  function parseGradient(bg) {
    if (!bg || bg === "none" || bg.indexOf("linear-gradient") < 0) return null;
    const m = bg.match(/linear-gradient\((.*)\)/);
    if (!m) return null;
    const inner = m[1];
    const colors = inner.match(/rgba?\([^)]+\)|#[0-9a-fA-F]{3,8}/g) || [];
    if (colors.length < 2) return null;
    let angle = 180;
    const deg = inner.match(/(-?\d+(?:\.\d+)?)deg/);
    if (deg) angle = parseFloat(deg[1]);
    else if (/\bto right\b/.test(inner)) angle = 90;
    else if (/\bto left\b/.test(inner)) angle = 270;
    else if (/\bto top\b/.test(inner)) angle = 0;
    return { cols: colors, angle };
  }

  function rasterizeViewport() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const { w: vw, h: vh } = viewSize();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    const g = canvas.getContext("2d", { alpha: false });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const htmlBg = getComputedStyle(document.documentElement).backgroundColor;
    g.fillStyle = bodyBg && bodyBg !== "rgba(0, 0, 0, 0)" ? bodyBg : (htmlBg || "#0a1124");
    g.fillRect(0, 0, vw, vh);
    paintBackgroundImage(g, document.body, { left: 0, top: 0, width: vw, height: vh });

    function roundPath(x, y, w, h, rad) {
      rad = Math.max(0, Math.min(rad, w / 2, h / 2));
      g.beginPath();
      if (g.roundRect) g.roundRect(x, y, w, h, rad);
      else g.rect(x, y, w, h);
    }
    function fillGradient(r, grad) {
      const rad = (grad.angle - 90) * Math.PI / 180;
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const len = Math.abs(r.width * Math.cos(rad)) + Math.abs(r.height * Math.sin(rad));
      const lg = g.createLinearGradient(
        cx - Math.cos(rad) * len / 2,
        cy - Math.sin(rad) * len / 2,
        cx + Math.cos(rad) * len / 2,
        cy + Math.sin(rad) * len / 2
      );
      grad.cols.forEach((c, i) => lg.addColorStop(i / (grad.cols.length - 1), c));
      g.fillStyle = lg;
    }
    function visible(el) {
      if (!(el instanceof Element)) return false;
      if (el.id === "passage" || (el.closest && el.closest("#passage"))) return false;
      if (el.classList && el.classList.contains("passage-frame")) return false;
      if (el.tagName === "SCRIPT" || el.tagName === "NOSCRIPT" || el.tagName === "STYLE" || el.tagName === "LINK") return false;
      const cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) !== 0;
    }
    function applyClip(clip) {
      if (!clip) return;
      g.beginPath();
      g.rect(clip.left, clip.top, Math.max(0, clip.right - clip.left), Math.max(0, clip.bottom - clip.top));
      g.clip();
    }

    const items = [];
    function collect(el, clip) {
      if (!visible(el)) return;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      let nextClip = clip;
      if (cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.overflowY !== "visible") {
        nextClip = {
          left: Math.max(clip.left, r.left),
          top: Math.max(clip.top, r.top),
          right: Math.min(clip.right, r.right),
          bottom: Math.min(clip.bottom, r.bottom),
        };
      }
      if (r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw && r.width > 0.4 && r.height > 0.4) {
        items.push({
          el, cs, r, clip: nextClip,
          fixed: cs.position === "fixed" || cs.position === "sticky",
        });
      }
      for (const child of el.children) collect(child, nextClip);
    }
    collect(document.body, { left: 0, top: 0, right: vw, bottom: vh });
    items.sort((a, b) => (a.fixed === b.fixed ? 0 : a.fixed ? 1 : -1));

    for (const it of items) {
      const { el, cs, r, clip } = it;
      g.save();
      applyClip(clip);
      g.globalAlpha = Number(cs.opacity);
      const rad = parseFloat(cs.borderTopLeftRadius) || 0;
      const grad = parseGradient(cs.backgroundImage);
      const bgc = cs.backgroundColor;
      if (grad || (bgc && bgc !== "rgba(0, 0, 0, 0)" && bgc !== "transparent")) {
        if (grad) fillGradient(r, grad);
        else g.fillStyle = bgc;
        roundPath(r.left, r.top, r.width, r.height, rad);
        g.fill();
      } else if (cs.backgroundImage && cs.backgroundImage !== "none") {
        g.save();
        roundPath(r.left, r.top, r.width, r.height, rad);
        g.clip();
        paintBackgroundImage(g, el, r);
        g.restore();
      }
      const bw = parseFloat(cs.borderTopWidth) || 0;
      if (bw > 0 && cs.borderTopStyle !== "none") {
        g.strokeStyle = cs.borderTopColor;
        g.lineWidth = bw;
        roundPath(r.left + bw / 2, r.top + bw / 2, Math.max(0, r.width - bw), Math.max(0, r.height - bw), Math.max(0, rad - bw / 2));
        g.stroke();
      }
      if (el.tagName === "CANVAS") {
        try { g.drawImage(el, r.left, r.top, r.width, r.height); } catch {}
      } else if (el.tagName === "IMG" && el.complete && el.naturalWidth) {
        try { g.drawImage(el, r.left, r.top, r.width, r.height); } catch {}
      }
      g.restore();
    }

    function drawTextNode(node, clip) {
      const text = node.textContent;
      if (!text || !text.trim()) return;
      const el = node.parentElement;
      if (!el || !visible(el)) return;
      const cs = getComputedStyle(el);
      g.save();
      applyClip(clip);
      g.globalAlpha = Number(cs.opacity);
      g.fillStyle = cs.color;
      g.font = cs.fontStyle + " " + cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      g.textBaseline = "alphabetic";
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = range.getClientRects();
      if (!rects.length) {
        g.restore();
        return;
      }
      const paint = (slice, rr) => {
        if (!slice || rr.bottom < 0 || rr.top > vh || rr.width === 0) return;
        const metrics = g.measureText(slice);
        const ascent = metrics.actualBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
        g.fillText(slice, rr.left, rr.top + ascent);
      };
      if (rects.length === 1) {
        paint(text, rects[0]);
        g.restore();
        return;
      }
      let start = 0;
      for (let line = 0; line < rects.length && start < text.length; line++) {
        const rr = rects[line];
        let end = text.length;
        if (line < rects.length - 1) {
          let lo = start;
          let hi = text.length;
          const lineTop = rr.top;
          while (lo < hi) {
            const mid = (lo + hi) >> 1;
            range.setStart(node, mid);
            range.setEnd(node, Math.min(text.length, mid + 1));
            const cr = range.getBoundingClientRect();
            if ((cr.width || cr.height) && cr.top > lineTop + 2) hi = mid;
            else lo = mid + 1;
          }
          end = Math.max(start + 1, lo);
        }
        paint(text.slice(start, end), rr);
        start = end;
      }
      g.restore();
    }
    function textWalk(el, clip) {
      if (!visible(el)) return;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      let nextClip = clip;
      if (cs.overflow !== "visible" || cs.overflowX !== "visible" || cs.overflowY !== "visible") {
        nextClip = {
          left: Math.max(clip.left, r.left),
          top: Math.max(clip.top, r.top),
          right: Math.min(clip.right, r.right),
          bottom: Math.min(clip.bottom, r.bottom),
        };
      }
      for (const child of el.childNodes) {
        if (child.nodeType === 3) drawTextNode(child, nextClip);
        else if (child.nodeType === 1) textWalk(child, nextClip);
      }
    }
    textWalk(document.body, { left: 0, top: 0, right: vw, bottom: vh });
    return { canvas, dpr, w: vw, h: vh };
  }

  function makeTiles(w, h, cell) {
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const n = cols * rows;
    const delay = new Float32Array(n);
    const xs = new Float32Array(n);
    const ys = new Float32Array(n);
    const ws = new Float32Array(n);
    const hs = new Float32Array(n);
    const rim = new Array(n);
    const cx = w / 2;
    const cy = h / 2;
    let maxDist = 1;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const px = x * cell;
        const py = y * cell;
        xs[i] = px;
        ys[i] = py;
        ws[i] = Math.min(cell, w - px);
        hs[i] = Math.min(cell, h - py);
        const dist = Math.hypot(px + cell / 2 - cx, py + cell / 2 - cy);
        if (dist > maxDist) maxDist = dist;
        delay[i] = dist;
        rim[i] = (x + y) % 2 === 0 ? "rgba(147, 182, 255, 0.85)" : "rgba(94, 200, 216, 0.8)";
      }
    }
    const span = 0.78;
    for (let i = 0; i < n; i++) {
      delay[i] = Math.min(span, delay[i] / maxDist * span * 0.94 + cellNoise(i, 3) * span * 0.06);
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => delay[a] - delay[b]);
    return { cols, rows, cell, n, delay, order, x: xs, y: ys, w: ws, h: hs, rim };
  }

  function drawLiftedTile(g, snap, dpr, tile, i, local) {
    const x = tile.x[i];
    const y = tile.y[i];
    const tw = tile.w[i];
    const th = tile.h[i];
    const lift = 6 * Math.sin(local * Math.PI);
    const scale = 1 - 0.12 * easeOut(local);
    const tilt = ((i & 1) ? 1 : -1) * 0.1 * Math.sin(local * Math.PI);
    const flip = 1 - 0.16 * Math.sin(local * Math.PI);
    const fade = local < 0.62 ? 1 : 1 - (local - 0.62) / 0.38;
    const cx = x + tw / 2;
    const cy = y + th / 2 - lift;
    g.save();
    g.translate(cx, cy);
    g.rotate(tilt);
    g.scale(scale * flip, scale);
    g.globalAlpha = fade;
    g.drawImage(
      snap.canvas,
      Math.round(x * dpr),
      Math.round(y * dpr),
      Math.max(1, Math.round(tw * dpr)),
      Math.max(1, Math.round(th * dpr)),
      -tw / 2,
      -th / 2,
      tw,
      th
    );
    g.globalAlpha = fade * 0.9;
    g.strokeStyle = tile.rim[i];
    g.lineWidth = 1;
    g.strokeRect(-tw / 2 + 0.5, -th / 2 + 0.5, Math.max(0, tw - 1), Math.max(0, th - 1));
    g.restore();
    g.globalAlpha = 1;
  }

  function drawIvoryFlip(g, tile, i, local) {
    const ease = easeInOut(Math.min(1, local / 0.72));
    const tw = tile.w[i];
    const th = tile.h[i];
    const inset = (1 - ease) * 1.1;
    const flip = Math.max(0.18, 1 - ease * 0.82);
    g.globalAlpha = 1;
    g.fillStyle = IVORY;
    g.fillRect(
      tile.x[i] + inset,
      tile.y[i] + (th * (1 - flip)) / 2,
      Math.max(0, tw - inset * 2),
      Math.max(0, th * flip)
    );
  }

  function previewSales() {
    try {
      return /(?:^|[?&])passage=preview(?:&|$)/.test(location.search);
    } catch {
      return false;
    }
  }

  function waitForSphere() {
    if (page !== "dev") return Promise.resolve();
    const fonts = document.fonts && document.fonts.ready
      ? document.fonts.ready.catch(() => {})
      : Promise.resolve();
    const started = performance.now();
    return fonts.then(() => new Promise((resolve) => {
      const tick = () => {
        if ((spherePainted(document) && miniPainted(document)) || performance.now() - started > 900) resolve();
        else requestAnimationFrame(tick);
      };
      tick();
    }));
  }

  function previewLayoutKey(doc) {
    const top = doc.getElementById("topbar") || doc.querySelector("header, .mast");
    const hero = doc.querySelector("h1, .wordmark");
    const btn = doc.querySelector(".alios-boot, .tty-btn, .mast");
    const box = (el) => {
      if (!el) return "0";
      const r = el.getBoundingClientRect();
      return [r.top, r.height, r.width].map((n) => n.toFixed(1)).join(",");
    };
    return [box(top), box(hero), box(btn), doc.documentElement.scrollHeight].join("|");
  }

  function spherePainted(doc) {
    const cv = doc.getElementById("sphere");
    if (!cv) return true;
    if (cv.width < 2 || cv.height < 2) return false;
    if (doc.getElementById("sphere") && !(Number(doc.documentElement.dataset.sphereLabels) > 0)) return false;
    try {
      const g = cv.getContext("2d");
      const sample = g.getImageData(0, 0, cv.width, cv.height).data;
      let lit = 0;
      for (let i = 0; i < sample.length; i += 32) {
        if (sample[i] + sample[i + 1] + sample[i + 2] > 90) lit += 1;
        if (lit > 24) return true;
      }
    } catch {
      return true;
    }
    return false;
  }

  function miniPainted(doc) {
    if (!doc.getElementById("sphere")) return true;
    const cv = doc.querySelector("#mini canvas");
    if (!cv || cv.width < 2 || cv.height < 2) return false;
    try {
      const sample = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      for (let i = 3; i < sample.length; i += 16) {
        if (sample[i] > 20) return true;
      }
    } catch {
      return true;
    }
    return false;
  }

  function waitForPreviewLayout(doc) {
    return new Promise((resolve) => {
      let last = "";
      let stable = 0;
      const started = performance.now();
      const tick = () => {
        let key = "";
        try { key = previewLayoutKey(doc); } catch { resolve(); return; }
        if (key && key === last) stable += 1;
        else {
          stable = 0;
          last = key;
        }
        const painted = spherePainted(doc) && miniPainted(doc);
        if ((stable >= 3 && painted) || performance.now() - started > 1800) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function loadPreviewFonts(doc) {
    if (!doc.fonts) return Promise.resolve();
    const sales = doc.documentElement.dataset.page === "sales";
    const faces = sales
      ? ['400 16px "Source Sans 3"', '600 16px "Source Sans 3"', '700 48px Fraunces', 'italic 700 48px Fraunces']
      : ['400 15px "IBM Plex Mono"', '500 13px "IBM Plex Mono"', '500 14px "IBM Plex Mono"', '700 16px Fraunces', 'italic 700 48px Fraunces'];
    return Promise.all(faces.map((face) => doc.fonts.load(face).catch(() => {})))
      .then(() => doc.fonts.ready)
      .catch(() => {});
  }

  const previewCache = new Map();

  function mountPreview(src) {
    const iframe = document.createElement("iframe");
    iframe.className = "passage-frame";
    iframe.title = "";
    iframe.tabIndex = -1;
    iframe.setAttribute("aria-hidden", "true");
    iframe.setAttribute("scrolling", "no");
    iframe.style.background = src.indexOf("/sales/") >= 0 ? IVORY : "#0a1124";
    fitPreviewFrame(iframe);
    iframe.src = src;
    document.body.appendChild(iframe);
    const ready = new Promise((resolve) => {
      let settled = false;
      let settling = false;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        resolve(ok);
      };
      const settleDoc = () => {
        try {
          const doc = iframe.contentDocument;
          if (!doc || !doc.body) return false;
          if (settling) return true;
          settling = true;
          doc.documentElement.classList.add("passage-preview", "passage-settled", "passage-arrive", "passage-hold", "js");
          try { iframe.contentWindow.scrollTo(0, 0); } catch {}
          loadPreviewFonts(doc).then(() => waitForPreviewLayout(doc)).then(() => finish(true));
          return true;
        } catch {
          return false;
        }
      };
      iframe.addEventListener("load", () => {
        settleDoc();
      }, { once: true });
      const poll = () => {
        if (settled) return;
        if (settleDoc()) return;
        setTimeout(poll, 40);
      };
      setTimeout(poll, 40);
      setTimeout(() => finish(settleDoc()), 4000);
    });
    return { iframe, ready };
  }

  function cachedPreview(src) {
    const existing = previewCache.get(src);
    if (existing && existing.iframe.isConnected) return existing;
    const preview = mountPreview(src);
    previewCache.set(src, preview);
    return preview;
  }

  function warmPreviews() {
    if (previewSales()) return;
    if (page === "welcome") {
      cachedPreview("/sales/?passage=preview");
      cachedPreview("/?passage=preview");
    } else if (page === "sales") {
      cachedPreview("/?passage=preview");
      loadMini();
    } else if (page === "dev") {
      cachedPreview("/sales/?passage=preview");
    }
  }

  function fitPreviewFrame(iframe) {
    const view = viewSize();
    iframe.style.position = "fixed";
    iframe.style.inset = "0px";
    iframe.style.left = "0px";
    iframe.style.top = "0px";
    iframe.style.width = view.w + "px";
    iframe.style.height = view.h + "px";
  }

  function clipPreviewToRect(iframe, rect) {
    fitPreviewFrame(iframe);
    const view = viewSize();
    const top = Math.max(0, rect.top);
    const left = Math.max(0, rect.left);
    const right = Math.max(0, view.w - rect.right);
    const bottom = Math.max(0, view.h - rect.bottom);
    iframe.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px)`;
  }

  function revealPreviewInDoor(preview, ghost) {
    clipPreviewToRect(preview.iframe, ghost.getBoundingClientRect());
    preview.iframe.classList.add("is-live", "is-front");
    ghost.classList.add("is-revealing");
  }

  function presentPreview(preview, color, front) {
    fitPreviewFrame(preview.iframe);
    preview.iframe.style.clipPath = "none";
    preview.iframe.classList.remove("is-primed");
    preview.iframe.classList.add("is-live");
    preview.iframe.classList.toggle("is-front", !!front);
    if (color) {
      document.documentElement.style.background = color;
      document.body.style.background = color;
    }
    document.body.classList.add("passage-preview-front");
  }

  function paintCrtShutters(g, w, h, open, color) {
    const band = Math.max(0, h * clamp01(open));
    const edge = (h - band) / 2;
    g.clearRect(-8, -8, w + 16, h + 16);
    if (edge > 0.4) {
      g.fillStyle = color;
      g.fillRect(-8, -8, w + 16, edge + 10);
      g.fillRect(-8, h - edge - 2, w + 16, edge + 12);
    }
  }

  async function showPreview(preview) {
    const ok = await preview.ready;
    if (!ok) return false;
    preview.iframe.classList.add("is-live");
    await nextFrames(1);
    return true;
  }

  function mountSalesFrame() {
    return cachedPreview("/sales/?passage=preview");
  }

  async function pixelExit() {
    if (reduce) return crossfade(IVORY, 320);
    document.documentElement.classList.add("passage-freeze");
    const snap = rasterizeViewport();
    const sales = mountSalesFrame();
    const root = overlay("transparent");
    root.style.background = "transparent";
    const canvas = root.querySelector("canvas");
    canvas.style.background = "transparent";
    const { g, w, h } = fitCss(canvas);
    g.clearRect(0, 0, w, h);
    const glyph = buildDollar(dollarCell(w, h));
    const tiles = makeTiles(w, h, tileCell());
    const base = makeLayer(w, h, 1);
    base.g.imageSmoothingEnabled = false;
    base.g.drawImage(snap.canvas, 0, 0, w, h);
    let settled = 0;
    let frameReady = false;
    let waveOrigin = 0;
    const opened = new Uint8Array(tiles.n);
    sales.ready.then((ok) => {
      frameReady = !!ok;
      if (ok) sales.iframe.classList.add("is-primed");
    });
    drawDollar(g, w, h, glyph, 1, 0.08, DOLLAR_IVORY, 0);
    const ac = skippable(root);
    const start = performance.now();
    const dur = 1700;
    const buildMs = 360;
    const waveAt = 380;
    const waveMs = 980;
    const tileLife = 0.24;
    let covering = false;
    let waveClock = 0;
    let waveLast = 0;
    const clearTile = (i) => {
      base.g.clearRect(tiles.x[i], tiles.y[i], tiles.w[i], tiles.h[i]);
    };
    const paintCover = () => {
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = false;
      g.drawImage(base.canvas, 0, 0, w, h);
    };
    await new Promise((resolve) => {
      const frame = (now) => {
        const elapsed = now - start;
        const build = easeOut(clamp01(elapsed / buildMs));
        const salesReady = frameReady;
        if (salesReady && !covering && elapsed >= waveAt && build >= 0.999) {
          covering = true;
          waveOrigin = now;
          g.clearRect(0, 0, w, h);
          paintCover();
          presentPreview(sales, IVORY, false);
        }
        if (waveOrigin) {
          if (!waveLast) waveLast = waveOrigin;
          waveClock += Math.min(34, Math.max(0, now - waveLast));
          waveLast = now;
        }
        const waveElapsed = waveClock;
        const wave = waveOrigin ? easeInOut(clamp01(waveElapsed / waveMs)) : 0;
        const fade = wave < 1 ? 0 : easeInOut(clamp01((waveElapsed - waveMs) / Math.max(1, dur - waveAt - waveMs)));
        if (wave >= 1) {
          while (settled < tiles.n) {
            const i = tiles.order[settled];
            if (!opened[i]) {
              clearTile(i);
              opened[i] = 1;
            }
            settled += 1;
          }
          base.g.clearRect(0, 0, w, h);
        }
        g.clearRect(0, 0, w, h);
        if (covering && wave < 1) {
          g.globalAlpha = 1;
          g.imageSmoothingEnabled = false;
          while (settled < tiles.n) {
            const i = tiles.order[settled];
            if ((wave - tiles.delay[i]) / tileLife < 1) break;
            if (!opened[i]) {
              clearTile(i);
              opened[i] = 1;
            }
            settled += 1;
          }
          for (let k = settled; k < tiles.n; k++) {
            const i = tiles.order[k];
            const local = (wave - tiles.delay[i]) / tileLife;
            if (local <= 0) break;
            if (!opened[i]) {
              clearTile(i);
              opened[i] = 1;
            }
          }
          paintCover();
          for (let k = settled; k < tiles.n; k++) {
            const i = tiles.order[k];
            const local = (wave - tiles.delay[i]) / tileLife;
            if (local <= 0) break;
            drawIvoryFlip(g, tiles, i, Math.min(1, local));
            drawLiftedTile(g, snap, snap.dpr, tiles, i, Math.min(1, local));
          }
          g.globalAlpha = 1;
        }
        const ink = wave > 0.22 ? DOLLAR_BRICK : DOLLAR_IVORY;
        const dollarAlpha = wave >= 1 ? 1 - fade : 1;
        drawDollar(g, w, h, glyph, dollarAlpha, build, ink, fade);
        fadeSkip(root, Math.min(1, elapsed / dur));
        const waveDone = wave >= 1 && fade >= 1;
        const waitingForSales = !salesReady && elapsed < 1600;
        const keepGoing = !ac.signal.aborted && elapsed < 2800 && (waitingForSales || !waveDone);
        if (keepGoing) {
          requestAnimationFrame(frame);
        } else {
          if (salesReady) {
            presentPreview(sales, IVORY, false);
            base.g.clearRect(0, 0, w, h);
          }
          g.clearRect(0, 0, w, h);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  function paintPixelHold() {
    if (previewSales()) {
      document.documentElement.classList.add("passage-preview", "passage-settled", "passage-arrive", "passage-hold");
      settleArrival();
    }
  }

  function paintPowerHold() {
    if (previewSales()) return;
    if (page !== "dev") return;
    if (document.documentElement.getAttribute("data-passage") !== "power") return;
    if (!document.documentElement.classList.contains("passage-pending")) return;
    const root = overlay(CREAM);
    root.style.background = "#05070d";
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    g.fillStyle = "#05070d";
    g.fillRect(-2, -2, w + 4, h + 4);
    g.fillStyle = CREAM;
    g.fillRect(-2, (h - 3) / 2, w + 4, 3);
  }

  async function pixelEnter() {
    settleArrival();
    releasePendingCover();
    document.getElementById("passage")?.remove();
    document.documentElement.classList.add("passage-settled");
    scrollTo(0, 0);
  }

  function loadMini() {
    if (window.miniAli) return Promise.resolve();
    return new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "/js/mini.js";
      s.onload = () => resolve();
      s.onerror = () => resolve();
      document.head.appendChild(s);
    });
  }

  async function powerExit() {
    if (reduce) return crossfade(CREAM, 320);
    const preview = cachedPreview("/?passage=preview");
    document.documentElement.classList.add("passage-freeze");
    const root = overlay("transparent");
    root.style.background = "transparent";
    root.style.zIndex = "2147483004";
    const canvas = root.querySelector("canvas");
    canvas.style.background = "transparent";
    const { g, w, h } = fit(canvas);
    const skip = root.querySelector(".passage-skip");
    if (skip) {
      skip.style.opacity = "0";
      skip.style.color = "#f3eee6";
    }
    g.clearRect(0, 0, w, h);
    const miniReady = loadMini();
    const sprite = document.createElement("canvas");
    sprite.width = 61;
    sprite.height = 46;
    const ac = skippable(root);
    let previewReady = false;
    let previewShown = false;
    const showPreviewUnder = () => {
      if (previewShown || !previewReady) return;
      previewShown = true;
      presentPreview(preview, "#0a1124", false);
    };
    preview.ready.then((ok) => {
      previewReady = !!ok;
    });
    await Promise.race([miniReady, wait(240)]);
    const dur = 1180;
    const introMs = 560;
    const collapseMs = 240;
    const unrollMs = 420;
    let clock = 0;
    let last = 0;
    let collapseClock = 0;
    let unrollClock = 0;
    let collapsing = false;
    let unrolling = false;
    await new Promise((resolve) => {
      const frame = (now) => {
        if (!last) last = now;
        const dt = Math.min(32, Math.max(0, now - last));
        last = now;
        clock += dt;
        const elapsed = clock;
        const intro = easeInOut(clamp01(elapsed / introMs));
        const t = Math.min(1, elapsed / dur);
        const pressed = t > 0.52 || ac.signal.aborted;
        const canCollapse = intro >= 1 && (t >= 1 || ac.signal.aborted) && (previewReady || ac.signal.aborted || elapsed > 2400);
        if (canCollapse) collapsing = true;
        if (collapsing) collapseClock += dt;
        const collapse = collapsing ? easeInOut(Math.min(1, collapseClock / (ac.signal.aborted ? 1 : collapseMs))) : 0;
        if (collapse >= 1) showPreviewUnder();
        if (collapse >= 1 && previewReady) showPreviewUnder();
        if (collapse >= 1 && (previewShown || ac.signal.aborted || elapsed > 2600)) {
          unrolling = true;
        }
        if (unrolling) unrollClock += dt;
        if (window.miniAli) {
          const live = document.getElementById("mini");
          if (live) live.hidden = true;
        }
        if (skip) {
          const skipFade = collapse > 0.15 ? Math.max(0, 1 - (collapse - 0.15) / 0.45) : intro;
          skip.style.opacity = String(0.8 * skipFade);
        }
        if (unrolling) {
          const u = Math.min(1, unrollClock / (ac.signal.aborted ? 1 : unrollMs));
          const open = Math.max(0.05, easeOut(Math.min(1, Math.max(u, 0.02) * 1.12)));
          paintCrtShutters(g, w, h, open, "#05070d");
          const beam = Math.max(0, 1 - u / 0.28);
          if (beam > 0.02) {
            g.fillStyle = CREAM;
            g.globalAlpha = beam;
            g.fillRect(0, (h - 3) / 2, w, 3);
            g.globalAlpha = 1;
          }
          if (skip) skip.style.opacity = String(Math.max(0, 0.35 * (1 - u / 0.4)));
          if (u < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
          else {
            if (skip) skip.style.opacity = "0";
            g.clearRect(0, 0, w, h);
            resolve();
          }
          return;
        }
        g.clearRect(0, 0, w, h);
        g.globalAlpha = 1;
        g.fillStyle = "#14110e";
        g.globalAlpha = 0.38 * (collapse > 0 ? 1 : intro);
        g.fillRect(-2, -2, w + 4, h + 4);
        g.globalAlpha = 1;
        const scale = w < 700 ? 4 : 6;
        const spriteW = 61 * scale;
        const spriteH = 46 * scale;
        const sx = w / 2 - spriteW - 18;
        const sy = h / 2 - spriteH / 2;
        const bx = w / 2 + 54;
        const by = h / 2 + 8;
        const fadeCast = (collapse > 0 ? Math.max(0, 1 - collapse / 0.55) : 1) * intro;
        if (!previewShown) {
          g.globalAlpha = fadeCast;
          g.fillStyle = "#2a241e";
          g.beginPath();
          g.arc(bx, by, w < 700 ? 28 : 36, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = pressed ? "#efe8d8" : "#8c2f2a";
          g.lineWidth = 4;
          g.beginPath();
          g.arc(bx, by, w < 700 ? 14 : 18, 0, Math.PI * 2);
          g.stroke();
          g.fillStyle = pressed ? "#efe8d8" : "#8c2f2a";
          g.fillRect(bx - 2, by - (w < 700 ? 22 : 28), 4, w < 700 ? 12 : 16);
          if (window.miniAli && window.miniAli.stamp) {
            window.miniAli.stamp(sprite, pressed ? "wave2" : "idle0");
            g.imageSmoothingEnabled = false;
            g.drawImage(sprite, sx, sy, spriteW, spriteH);
          }
          g.globalAlpha = 1;
        }
        if (collapse > 0) {
          const shut = Math.max(3, h * (1 - collapse));
          g.fillStyle = "#05070d";
          g.fillRect(-8, -8, w + 16, (h - shut) / 2 + 10);
          g.fillRect(-8, (h + shut) / 2 - 2, w + 16, (h - shut) / 2 + 12);
          g.fillStyle = CREAM;
          g.fillRect(0, (h - 3) / 2, w, 3);
        }
        if (collapse >= 1) {
          g.fillStyle = "#05070d";
          g.fillRect(-8, -8, w + 16, h + 16);
          g.fillStyle = CREAM;
          g.fillRect(-8, (h - 3) / 2, w + 16, 3);
        }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    if (!previewShown) return;
    presentPreview(preview, "#0a1124", false);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    if (skip) skip.style.opacity = "0";
    await nextFrames(2);
    writeHandoff("power", "#05070d", { revealed: true });
  }

  async function powerEnter() {
    settleArrival();
    const handoff = readHandoff();
    if (handoff && handoff.revealed) {
      releasePendingCover();
      document.getElementById("passage")?.remove();
      document.documentElement.classList.add("passage-settled");
      scrollTo(0, 0);
      await waitForSphere();
      return;
    }
    const root = overlay("#05070d");
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    g.fillStyle = "#05070d";
    g.fillRect(-2, -2, w + 4, h + 4);
    g.fillStyle = CREAM;
    g.fillRect(-2, (h - 3) / 2, w + 4, 3);
    settleArrival();
    document.documentElement.classList.add("passage-settled");
    root.style.background = "transparent";
    const ac = skippable(root);
    const dur = reduce ? 160 : 460;
    let start = 0;
    await new Promise((resolve) => {
      const frame = (now) => {
        if (!start) start = now;
        const t = Math.min(1, (now - start) / dur);
        paintCrtShutters(g, w, h, Math.max(0.02, easeOut(t)), "#05070d");
        fadeSkip(root, t);
        if (t === 0 || (t > 0 && document.documentElement.classList.contains("passage-pending"))) {
          releasePendingCover();
        }
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          fadeSkip(root, 1);
          g.clearRect(0, 0, w, h);
          releasePendingCover();
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  function cover(color) {
    const root = overlay(color);
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    return root;
  }

  const DEV_BG = {
    navy: "#0a1124",
    burgundy: "#1a0810",
    terminal: "#0c1218",
    crt: "#07140f",
    light: "#eceff6",
    glass: "#1a1d52",
  };

  function savedDevTheme() {
    try {
      const theme = JSON.parse(localStorage.getItem("an.theme") || "null");
      if (typeof theme === "string" && DEV_BG[theme]) return theme;
    } catch {}
    return "navy";
  }

  function doorCover(sales) {
    if (sales) return IVORY;
    if (page === "dev") {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg-1").trim();
      if (bg) return bg;
    }
    return DEV_BG[savedDevTheme()];
  }

  function freezeDoors() {
    document.querySelectorAll(".doors .door").forEach((door) => {
      const rect = door.getBoundingClientRect();
      door.style.transition = "none";
      door.style.flex = "0 0 auto";
      door.style.width = rect.width + "px";
      door.style.height = rect.height + "px";
    });
  }

  function copyCanvases(from, to) {
    const src = from.querySelectorAll("canvas");
    const dst = to.querySelectorAll("canvas");
    src.forEach((canvas, i) => {
      const target = dst[i];
      if (!target) return;
      target.width = canvas.width;
      target.height = canvas.height;
      try { target.getContext("2d").drawImage(canvas, 0, 0); } catch {}
    });
  }

  async function doorExit(link) {
    const door = link.closest(".door") || link;
    const sales = link.dataset.pageLink === "sales";
    const color = doorCover(sales);
    document.documentElement.style.background = color;
    document.body.style.background = color;
    if (reduce) return crossfade(color, 320);
    const rect = door.getBoundingClientRect();
    const ghost = door.cloneNode(true);
    ghost.removeAttribute("href");
    ghost.classList.add("door-ghost");
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    ghost.style.background = color;
    ghost.style.opacity = "1";
    const sourceNodes = [door, ...door.querySelectorAll("*")];
    const cloneNodes = [ghost, ...ghost.querySelectorAll("*")];
    sourceNodes.forEach((node, i) => {
      const clone = cloneNodes[i];
      if (!clone || node.tagName !== "CANVAS") return;
      const box = node.getBoundingClientRect();
      clone.style.width = box.width + "px";
      clone.style.height = box.height + "px";
    });
    ghost.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    const hold = document.createElement("div");
    hold.className = door.className + " door-ghost-hold";
    hold.style.left = "0px";
    hold.style.top = "0px";
    hold.style.width = "100%";
    hold.style.height = "100%";
    while (ghost.firstChild) hold.appendChild(ghost.firstChild);
    ghost.appendChild(hold);
    copyCanvases(door, hold);
    document.body.appendChild(ghost);
    freezeDoors();
    document.body.classList.add("is-leaving");
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const preview = cachedPreview(sales ? "/sales/?passage=preview" : "/?passage=preview");
    let previewReady = false;
    preview.ready.then((ok) => {
      previewReady = !!ok;
      if (previewReady) revealPreviewInDoor(preview, ghost);
    });
    if (previewReady) revealPreviewInDoor(preview, ghost);
    const view = viewSize();
    requestAnimationFrame(() => {
      ghost.classList.add("is-expanding");
      ghost.style.left = "-8px";
      ghost.style.top = "-8px";
      ghost.style.width = view.w + 16 + "px";
      ghost.style.height = view.h + 16 + "px";
    });
    const ac = new AbortController();
    const armedAt = performance.now() + 280;
    const stop = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      if (event.type === "click" && performance.now() < armedAt) return;
      ac.abort();
    };
    addEventListener("keydown", stop);
    ghost.addEventListener("click", stop);
    const armClick = () => addEventListener("click", stop);
    requestAnimationFrame(armClick);
    const started = performance.now();
    const coversView = () => {
      const box = ghost.getBoundingClientRect();
      const size = viewSize();
      return box.left <= 0 && box.top <= 0 && box.right >= size.w && box.bottom >= size.h;
    };
    await new Promise((resolve) => {
      const tick = () => {
        if (previewReady) revealPreviewInDoor(preview, ghost);
        if (coversView()) {
          document.querySelectorAll(".doors .door").forEach((node) => { node.style.visibility = "hidden"; });
        }
        const elapsed = performance.now() - started;
        if (ac.signal.aborted || (elapsed >= 620 && coversView() && previewReady) || elapsed >= 2200) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    removeEventListener("keydown", stop);
    ghost.removeEventListener("click", stop);
    removeEventListener("click", stop);
    const landed = viewSize();
    ghost.style.transition = "none";
    ghost.style.left = "-8px";
    ghost.style.top = "-8px";
    ghost.style.width = landed.w + 16 + "px";
    ghost.style.height = landed.h + 16 + "px";
    document.querySelectorAll(".doors .door").forEach((node) => { node.style.visibility = "hidden"; });
    const ready = previewReady || await preview.ready;
    if (ready) {
      presentPreview(preview, color, true);
      document.querySelectorAll(".doors .door").forEach((node) => { node.style.visibility = "hidden"; });
      await nextFrames(2);
      ghost.style.transition = "opacity 180ms ease";
      ghost.style.opacity = "0";
      await wait(180);
      ghost.classList.add("is-covered");
      await nextFrames(1);
    }
  }

  async function doorEnter() {
    settleArrival();
    releasePendingCover();
    document.getElementById("passage")?.remove();
    document.body.classList.remove("is-leaving");
  }

  function kindFor(link) {
    const dest = link.dataset.pageLink;
    if (page === "welcome" && dest === "sales") return "door-sales";
    if (page === "welcome" && dest === "dev") return "door-dev";
    if (dest === "sales") return "pixel";
    if (dest === "dev") return "power";
    return "fade";
  }

  function isBackForward() {
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      return !!(nav && nav.type === "back_forward");
    } catch {
      return false;
    }
  }

  let busy = false;
  document.addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("a[data-page-link]");
    if (!link || busy) return;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.target === "_blank") return;
    event.preventDefault();
    busy = true;
    const kind = kindFor(link);
    try { history.scrollRestoration = "manual"; } catch {}
    const color = kind === "door-sales" || kind === "door-dev"
      ? doorCover(kind === "door-sales")
      : coverColor(kind);
    if (kind !== "pixel" && kind !== "door-sales" && kind !== "door-dev" && kind !== "power") writeHandoff(kind, color);
    const run = kind === "door-sales" || kind === "door-dev"
      ? doorExit(link)
      : kind === "pixel"
        ? pixelExit()
        : kind === "power"
          ? powerExit()
          : crossfade("#0a1124", 280);
    run.then(() => {
      const prior = readHandoff();
      const extra = prior && prior.revealed ? { revealed: true } : undefined;
      writeHandoff(kind, color, extra);
      location.href = link.href;
    }).catch(() => {
      location.href = link.href;
    });
  });

  let arrived = false;
  async   function arrive() {
    if (arrived) return;
    arrived = true;
    if (previewSales()) {
      document.documentElement.classList.add("passage-preview", "passage-settled", "passage-arrive", "passage-hold");
      document.documentElement.classList.remove("passage-pending");
      document.getElementById("passage")?.remove();
      settleArrival();
      return;
    }
    if (isBackForward()) {
      resetChrome();
      return;
    }
    const handoff = readHandoff();
    if (!handoff) {
      releaseChrome();
      warmPreviews();
      return;
    }
    document.documentElement.classList.add("passage-arrive", "passage-hold");
    try { history.scrollRestoration = "manual"; } catch {}
    settleArrival();
    try {
      settleArrival();
      if (handoff.kind === "pixel" && page === "sales") await pixelEnter();
      else if (handoff.kind === "power" && page === "dev") await powerEnter();
      else if (handoff.kind === "door-sales" || handoff.kind === "door-dev") {
        await doorEnter();
      }
      settleArrival();
      await waitForSphere();
      await nextFrames(2);
    } finally {
      const root = document.getElementById("passage");
      if (root) root.remove();
      document.querySelectorAll(".door-ghost").forEach((node) => node.remove());
      document.body.classList.remove("is-leaving", "passage-preview-front");
      document.documentElement.classList.remove("passage-freeze", "passage-hold");
      settleArrival();
      clearHandoff();
      warmPreviews();
      dispatchEvent(new Event("passage:done"));
    }
  }

  addEventListener("pageshow", (event) => {
    if (event.persisted || isBackForward()) {
      resetChrome();
      document.documentElement.classList.remove("passage-settled");
      busy = false;
      warmPreviews();
    }
  });

  paintPixelHold();
  paintPowerHold();
  enableDoorViewTransition();
  warmPreviews();
  if (previewSales()) {
    document.documentElement.classList.add("passage-preview", "passage-settled", "passage-arrive", "passage-hold");
    settleArrival();
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", arrive);
  } else arrive();
})();
