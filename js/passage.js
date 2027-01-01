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

  function writeHandoff(kind, color) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ kind, color, at: Date.now() }));
    } catch {}
  }

  function coverColor(kind, stored) {
    if (stored) return stored;
    if (kind === "door-sales") return "#f3eee6";
    if (kind === "power") return "#fff8ea";
    if (kind === "pixel") return "#05070d";
    return "#0a1124";
  }

  function releasePendingCover() {
    document.documentElement.classList.remove("passage-pending");
  }

  function clearHandoff() {
    try { sessionStorage.removeItem(KEY); } catch {}
    document.documentElement.classList.remove("passage-pending", "passage-arrive");
    document.documentElement.removeAttribute("data-passage");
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

  function skipViewTransition(event) {
    if (!event.viewTransition) return;
    if (readHandoff() || document.documentElement.classList.contains("passage-pending")) {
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
      const canvas = document.createElement("canvas");
      const skip = document.createElement("p");
      skip.className = "passage-skip";
      skip.textContent = "Skip";
      root.append(canvas, skip);
      document.body.appendChild(root);
    }
    if (color) root.style.background = color;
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
      if (!rgb) return "#f3eee6";
      r = Number(rgb[1]);
      g = Number(rgb[2]);
      b = Number(rgb[3]);
    }
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    return lum > 0.62 ? "#1c1712" : "#f3eee6";
  }

  function fadeSkip(root, t) {
    const skip = root && root.querySelector(".passage-skip");
    if (!skip) return;
    const fade = t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) / 0.38);
    skip.style.opacity = String(0.8 * fade);
  }

  function fit(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const g = canvas.getContext("2d", { alpha: true });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    return { g, w, h, dpr };
  }

  function easeOut(t) {
    return 1 - Math.pow(1 - t, 3);
  }
  function easeInOut(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function wait(ms, signal) {
    return new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
    });
  }

  function skippable(root) {
    const ac = new AbortController();
    const stop = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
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
    for (let y = 0; y < rows; y++) {
      const row = DOLLAR_MASK[y];
      for (let x = 0; x < cols; x++) bits[y * cols + x] = row.charCodeAt(x) === 49 ? 1 : 0;
    }
    const canvas = document.createElement("canvas");
    canvas.width = cols * cell;
    canvas.height = rows * cell;
    const g = canvas.getContext("2d");
    g.fillStyle = "#f4efe6";
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (bits[y * cols + x]) g.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    return { cols, rows, cell, canvas };
  }

  function drawDollar(g, w, h, glyph, alpha, rise) {
    const gw = glyph.canvas.width;
    const gh = glyph.canvas.height;
    const px = glyph.cell;
    const ox = Math.round((w - gw) / 2);
    const oy = Math.round((h - gh) / 2 + (1 - rise) * 8);
    g.save();
    g.globalAlpha = Math.min(1, alpha * 1.45);
    g.fillStyle = "#05070d";
    g.fillRect(ox - px * 6, oy - px * 6, gw + px * 12, gh + px * 12);
    g.globalAlpha = alpha;
    g.imageSmoothingEnabled = false;
    g.drawImage(glyph.canvas, ox, oy);
    g.restore();
  }

  function dollarCell(w, h) {
    return Math.min(w, h) < 700 ? 1 : 2;
  }

  function rgba(r, g, b, a) {
    return (a << 24) | (b << 16) | (g << 8) | r;
  }

  const GREEN = rgba(20, 224, 122, 255);
  const GREEN_HI = rgba(229, 255, 242, 255);
  const GREEN_SHADE = rgba(8, 92, 52, 255);
  const GREEN_GLOW = rgba(20, 224, 122, 96);
  const BLUE = rgba(47, 134, 255, 255);
  const BLUE_HI = rgba(231, 244, 255, 255);
  const BLUE_SHADE = rgba(13, 47, 120, 255);
  const BLUE_GLOW = rgba(47, 134, 255, 96);
  const DEAD = rgba(5, 7, 13, 255);

  function makeField(w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const g = canvas.getContext("2d", { alpha: true });
    const img = g.createImageData(w, h);
    return { canvas, g, img, buf: new Uint32Array(img.data.buffer), w, h };
  }

  function fitPixels(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    const g = canvas.getContext("2d", { alpha: true });
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.imageSmoothingEnabled = false;
    return { g, w, h, dpr };
  }

  function present(g, field) {
    field.g.putImageData(field.img, 0, 0);
    g.drawImage(field.canvas, 0, 0);
  }

  function dissolveCell() {
    return Math.min(innerWidth, innerHeight) < 700 ? 2 : 3;
  }

  function fillCell(field, x0, y0, cw, ch, color) {
    let x1 = x0 + cw;
    let y1 = y0 + ch;
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 > field.w) x1 = field.w;
    if (y1 > field.h) y1 = field.h;
    const buf = field.buf;
    const fw = field.w;
    for (let py = y0; py < y1; py++) {
      let i = py * fw + x0;
      for (let px = x0; px < x1; px++) buf[i++] = color;
    }
  }

  function glowCell(field, x0, y0, cw, ch, color) {
    let x1 = x0 + cw;
    let y1 = y0 + ch;
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 > field.w) x1 = field.w;
    if (y1 > field.h) y1 = field.h;
    const buf = field.buf;
    const fw = field.w;
    for (let py = y0; py < y1; py++) {
      let i = py * fw + x0;
      for (let px = x0; px < x1; px++, i++) if (buf[i] === 0) buf[i] = color;
    }
  }

  function countingOrder(die) {
    const n = die.length;
    const buckets = 2048;
    const counts = new Uint32Array(buckets);
    const keys = new Uint16Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.min(buckets - 1, (die[i] * buckets) | 0);
      keys[i] = k;
      counts[k]++;
    }
    const cursor = new Uint32Array(buckets);
    let sum = 0;
    for (let b = 0; b < buckets; b++) {
      cursor[b] = sum;
      sum += counts[b];
    }
    const order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[cursor[keys[i]]++] = i;
    return order;
  }

  function makeDissolve(w, h, cell) {
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const n = cols * rows;
    const die = new Float32Array(n);
    const tone = new Uint8Array(n);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x;
        const col = cellNoise(x, 0);
        const pace = 0.78 + cellNoise(x, 2) * 0.22;
        const fall = rows <= 1 ? 0 : y / (rows - 1);
        die[i] = Math.min(0.999, col * 0.34 + fall * 0.58 * pace + cellNoise(x, y) * 0.07);
        tone[i] = cellNoise(x, 5) > 0.48 ? 1 : 0;
      }
    }
    return {
      cols, rows, cell, die, tone,
      order: countingOrder(die),
      state: new Uint8Array(n),
      field: makeField(w, h),
      flareAt: 0,
      deadAt: 0,
      openAt: 0,
    };
  }

  function clearLooseGlow(field, x0, y0, cw, ch) {
    let x1 = x0 + cw;
    let y1 = y0 + ch;
    if (x0 < 0) x0 = 0;
    if (y0 < 0) y0 = 0;
    if (x1 > field.w) x1 = field.w;
    if (y1 > field.h) y1 = field.h;
    const buf = field.buf;
    const fw = field.w;
    for (let py = y0; py < y1; py++) {
      let i = py * fw + x0;
      for (let px = x0; px < x1; px++, i++) {
        const color = buf[i];
        if (color === GREEN_GLOW || color === BLUE_GLOW) buf[i] = 0;
      }
    }
  }

  function paintFlare(grid, i) {
    const { cols, cell, tone, field } = grid;
    const x = (i % cols) * cell;
    const y = ((i / cols) | 0) * cell;
    const blue = tone[i] === 1;
    const body = blue ? BLUE : GREEN;
    const hi = blue ? BLUE_HI : GREEN_HI;
    const shade = blue ? BLUE_SHADE : GREEN_SHADE;
    const glow = blue ? BLUE_GLOW : GREEN_GLOW;
    glowCell(field, x - 2, y - 2, cell + 4, cell + 4, glow);
    fillCell(field, x, y, cell, cell, body);
    fillCell(field, x, y, cell, 1, hi);
    fillCell(field, x, y, 1, cell, hi);
    if (cell > 1) {
      fillCell(field, x + cell - 1, y + 1, 1, cell - 1, shade);
      fillCell(field, x + 1, y + cell - 1, cell - 1, 1, shade);
    }
  }

  function paintDeadCell(grid, i) {
    const { cols, cell, field } = grid;
    const x = (i % cols) * cell;
    const y = ((i / cols) | 0) * cell;
    clearLooseGlow(field, x - 2, y - 2, cell + 4, cell + 4);
    fillCell(field, x, y, cell, cell, DEAD);
  }

  function stepDissolve(grid, progress) {
    const { order, die, state } = grid;
    const flare = 0.26;
    const n = order.length;
    while (grid.flareAt < n && die[order[grid.flareAt]] < progress) {
      const i = order[grid.flareAt++];
      if (state[i]) continue;
      state[i] = 1;
      paintFlare(grid, i);
    }
    while (grid.deadAt < n && die[order[grid.deadAt]] + flare < progress) {
      const i = order[grid.deadAt++];
      if (state[i] === 2) continue;
      state[i] = 2;
      paintDeadCell(grid, i);
    }
  }

  function stepReveal(grid, progress) {
    const { order, die, field, cols, cell } = grid;
    const n = order.length;
    while (grid.openAt < n && die[order[grid.openAt]] < progress) {
      const i = order[grid.openAt++];
      const x = (i % cols) * cell;
      const y = ((i / cols) | 0) * cell;
      fillCell(field, x, y, cell, cell, 0);
    }
  }

  async function pixelExit() {
    if (reduce) return crossfade("#05070d", 320);
    const root = overlay("transparent");
    const canvas = root.querySelector("canvas");
    document.documentElement.classList.add("passage-freeze");
    const { g, w, h } = fitPixels(canvas);
    const grid = makeDissolve(w, h, dissolveCell());
    const glyph = buildDollar(dollarCell(w, h));
    const ac = skippable(root);
    const start = performance.now();
    const dur = 1700;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        const die = easeInOut(Math.max(0, Math.min(1, (t - 0.04) / 0.86))) * 1.28;
        stepDissolve(grid, die);
        present(g, grid.field);
        const built = easeOut(Math.min(1, t / 0.28));
        drawDollar(g, w, h, glyph, Math.min(1, t * 5), built);
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          g.fillStyle = "#05070d";
          g.fillRect(0, 0, w, h);
          drawDollar(g, w, h, glyph, 1, 1);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async function pixelEnter() {
    settleArrival();
    const root = overlay("#05070d");
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fitPixels(canvas);
    const grid = makeDissolve(w, h, dissolveCell());
    const glyph = buildDollar(dollarCell(w, h));
    grid.field.buf.fill(DEAD);
    present(g, grid.field);
    if (!reduce) drawDollar(g, w, h, glyph, 1, 1);
    root.style.background = "transparent";
    releasePendingCover();
    const ac = skippable(root);
    const start = performance.now();
    const dur = reduce ? 240 : 1100;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        stepReveal(grid, easeInOut(t));
        present(g, grid.field);
        if (!reduce) drawDollar(g, w, h, glyph, Math.max(0, 1 - t / 0.28), 1);
        fadeSkip(root, t);
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          fadeSkip(root, 1);
          g.clearRect(0, 0, w, h);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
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
    if (reduce) return crossfade("#05070d", 320);
    await loadMini();
    const live = document.getElementById("mini");
    if (live) live.hidden = true;
    const root = overlay("transparent");
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    const sprite = document.createElement("canvas");
    sprite.width = 61;
    sprite.height = 46;
    const ac = skippable(root);
    const start = performance.now();
    const dur = 1700;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.fillStyle = "#14110e";
        g.fillRect(0, 0, w, h);
        const scale = w < 700 ? 4 : 6;
        const spriteW = 61 * scale;
        const spriteH = 46 * scale;
        const sx = w / 2 - spriteW - 18;
        const sy = h / 2 - spriteH / 2;
        const bx = w / 2 + 54;
        const by = h / 2 + 8;
        const pressed = t > 0.46;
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
        if (t > 0.62) {
          const skip = root.querySelector(".passage-skip");
          if (skip) skip.style.color = "#f3eee6";
          const p = easeInOut((t - 0.62) / 0.38);
          g.fillStyle = "#000";
          g.fillRect(0, 0, w, h);
          const line = Math.max(3, h * p);
          g.fillStyle = "#fff8ea";
          g.fillRect(0, (h - line) / 2, w, line);
          g.fillStyle = "rgba(255, 248, 234, 0.18)";
          for (let y = (h - line) / 2; y < (h + line) / 2; y += 3) g.fillRect(0, y, w, 1);
        }
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
  }

  async function powerEnter() {
    settleArrival();
    const root = overlay("#fff8ea");
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    g.fillStyle = "#fff8ea";
    g.fillRect(0, 0, w, h);
    root.style.background = "transparent";
    releasePendingCover();
    const ac = skippable(root);
    const start = performance.now();
    const dur = reduce ? 240 : 1100;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.clearRect(0, 0, w, h);
        const fade = 1 - easeInOut(t);
        g.fillStyle = "rgba(255, 248, 234, " + fade + ")";
        g.fillRect(0, 0, w, h);
        if (!reduce) {
          g.fillStyle = "rgba(10, 17, 36, " + (0.16 * fade) + ")";
          for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
        }
        fadeSkip(root, t);
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          fadeSkip(root, 1);
          g.clearRect(0, 0, w, h);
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
    if (sales) return "#f3eee6";
    // The developer page paints the saved theme, or navy when none is saved.
    // Welcome may have followed prefers-color-scheme, so the cover has to
    // match the destination rather than the door the visitor just clicked.
    if (page === "dev") {
      const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg-1").trim();
      if (bg) return bg;
    }
    return DEV_BG[savedDevTheme()];
  }

  async function doorExit(link) {
    const door = link.closest(".door") || link;
    const sales = link.dataset.pageLink === "sales";
    const color = doorCover(sales);
    writeHandoff(sales ? "door-sales" : "door-dev", color);
    if (reduce) return crossfade(color, 320);
    const rect = door.getBoundingClientRect();
    const ghost = door.cloneNode(true);
    ghost.removeAttribute("href");
    ghost.classList.add("door-ghost");
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
    const wash = document.createElement("div");
    wash.className = "door-wash";
    wash.style.background = color;
    ghost.appendChild(wash);
    document.body.classList.add("is-leaving");
    document.body.appendChild(ghost);
    const scale = Math.max(innerWidth / rect.width, innerHeight / rect.height) * 1.04;
    ghost.style.transformOrigin = "center center";
    requestAnimationFrame(() => {
      const dx = innerWidth / 2 - (rect.left + rect.width / 2);
      const dy = innerHeight / 2 - (rect.top + rect.height / 2);
      ghost.classList.add("is-expanding");
      ghost.style.transform = "translate(" + dx + "px," + dy + "px) scale(" + scale + ")";
    });
    const ac = new AbortController();
    const stop = (event) => {
      if (event.type === "keydown" && event.key !== "Escape") return;
      ac.abort();
    };
    addEventListener("keydown", stop);
    ghost.addEventListener("click", stop);
    await wait(1000, ac.signal);
    removeEventListener("keydown", stop);
    cover(color);
    ghost.remove();
  }

  async function doorEnter(kind, color) {
    const root = cover(color);
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    if (document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, wait(400)]);
    }
    settleArrival();
    root.style.background = "transparent";
    releasePendingCover();
    const ac = skippable(root);
    const start = performance.now();
    const dur = reduce ? 220 : 700;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.clearRect(0, 0, w, h);
        g.globalAlpha = 1 - easeInOut(t);
        g.fillStyle = color;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
        fadeSkip(root, t);
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          fadeSkip(root, 1);
          g.clearRect(0, 0, w, h);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  function kindFor(link) {
    const dest = link.dataset.pageLink;
    if (page === "welcome" && dest === "sales") return "door-sales";
    if (page === "welcome" && dest === "dev") return "door-dev";
    if (dest === "sales") return "pixel";
    if (dest === "dev") return "power";
    return "fade";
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
    writeHandoff(kind, color);
    const run = kind === "door-sales" || kind === "door-dev"
      ? doorExit(link)
      : kind === "pixel"
        ? pixelExit()
        : kind === "power"
          ? powerExit()
          : crossfade("#0a1124", 280);
    run.then(() => {
      writeHandoff(kind, color);
      location.href = link.href;
    }).catch(() => {
      location.href = link.href;
    });
  });

  async function arrive() {
    const handoff = readHandoff();
    if (!handoff) {
      clearHandoff();
      return;
    }
    document.documentElement.classList.add("passage-arrive");
    try { history.scrollRestoration = "manual"; } catch {}
    settleArrival();
    try {
      if (document.fonts && document.fonts.ready) {
        await Promise.race([document.fonts.ready, wait(500)]);
      }
      settleArrival();
      if (handoff.kind === "pixel" && page === "sales") await pixelEnter();
      else if (handoff.kind === "power" && page === "dev") await powerEnter();
      else if (handoff.kind === "door-sales" || handoff.kind === "door-dev") {
        await doorEnter(handoff.kind, coverColor(handoff.kind, handoff.color));
      }
      settleArrival();
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    } finally {
      const root = document.getElementById("passage");
      if (root) root.remove();
      document.querySelectorAll(".door-ghost").forEach((node) => node.remove());
      document.body.classList.remove("is-leaving");
      settleArrival();
      clearHandoff();
      dispatchEvent(new Event("passage:done"));
    }
  }

  addEventListener("pageshow", (event) => {
    if (event.persisted) {
      clearHandoff();
      document.getElementById("passage")?.remove();
      busy = false;
    }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arrive);
  else arrive();
})();
