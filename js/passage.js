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

  function writeHandoff(kind) {
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ kind, at: Date.now() }));
    } catch {}
  }

  function clearHandoff() {
    try { sessionStorage.removeItem(KEY); } catch {}
    document.documentElement.classList.remove("passage-pending");
    document.documentElement.removeAttribute("data-passage");
  }

  function overlay() {
    let root = document.getElementById("passage");
    if (root) return root;
    root = document.createElement("div");
    root.id = "passage";
    root.setAttribute("role", "presentation");
    const canvas = document.createElement("canvas");
    const skip = document.createElement("p");
    skip.className = "passage-skip";
    skip.textContent = "Skip";
    root.append(canvas, skip);
    document.body.appendChild(root);
    return root;
  }

  function fit(canvas) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = innerWidth;
    const h = innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { g, w, h };
  }

  function wait(ms, signal) {
    return new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      signal?.addEventListener("abort", () => { clearTimeout(t); resolve(); }, { once: true });
    });
  }

  function skippable(root) {
    const ac = new AbortController();
    const stop = () => ac.abort();
    root.addEventListener("click", stop);
    addEventListener("keydown", stop);
    return ac;
  }

  function crossfade(color, ms) {
    const root = overlay();
    const { g, w, h } = fit(root.querySelector("canvas"));
    const ac = skippable(root);
    const start = performance.now();
    return new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / ms);
        g.clearRect(0, 0, w, h);
        g.globalAlpha = t;
        g.fillStyle = color;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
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

  const DOLLAR = [
    "00111100",
    "01100110",
    "01100000",
    "00111100",
    "00000110",
    "01100110",
    "00111100",
    "00011000",
  ];

  function drawDollar(g, w, h, scale, alpha) {
    const px = Math.max(10, Math.round(Math.min(w, h) / 16));
    const ox = Math.round(w / 2 - (DOLLAR[0].length * px) / 2);
    const oy = Math.round(h / 2 - (DOLLAR.length * px) / 2);
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = "#f3eee6";
    DOLLAR.forEach((row, y) => {
      [...row].forEach((bit, x) => {
        if (bit === "1") g.fillRect(ox + x * px, oy + y * px * scale, px - 1, px - 1);
      });
    });
    g.restore();
  }

  async function pixelExit() {
    if (reduce) return crossfade("#f3eee6", 280);
    const cell = innerWidth < 700 ? 12 : 16;
    const cols = Math.ceil(innerWidth / cell);
    const rows = Math.ceil(innerHeight / cell);
    const root = overlay();
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    const ac = skippable(root);
    const start = performance.now();
    const dur = 820;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.clearRect(0, 0, w, h);
        const die = Math.max(0, (t - 0.18) / 0.82);
        g.fillStyle = "#05070d";
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            if (cellNoise(x, y) > die) continue;
            g.fillRect(x * cell, y * cell, cell, cell);
          }
        }
        const built = Math.min(1, t / 0.38);
        drawDollar(g, w, h, 0.35 + built * 0.65, Math.min(1, t * 2.4));
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else {
          g.fillStyle = "#05070d";
          g.fillRect(0, 0, w, h);
          drawDollar(g, w, h, 1, 1);
          resolve();
        }
      };
      requestAnimationFrame(frame);
    });
  }

  async function pixelEnter() {
    const root = overlay();
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    const cell = w < 700 ? 14 : 18;
    const cols = Math.ceil(w / cell);
    const rows = Math.ceil(h / cell);
    const ac = skippable(root);
    const start = performance.now();
    const dur = reduce ? 240 : 620;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.fillStyle = "#05070d";
        g.fillRect(0, 0, w, h);
        const fill = Math.min(1, t / 0.72);
        for (let y = 0; y < rows; y++) {
          for (let x = 0; x < cols; x++) {
            if (cellNoise(x, y) > fill) continue;
            g.fillStyle = "#f3eee6";
            g.fillRect(x * cell, y * cell, cell, cell);
          }
        }
        if (!reduce) drawDollar(g, w, h, 1, Math.max(0, 1 - t / 0.45));
        if (t > 0.72) {
          g.globalAlpha = (t - 0.72) / 0.28;
          g.fillStyle = "#f3eee6";
          g.fillRect(0, 0, w, h);
          g.globalAlpha = 1;
        }
        canvas.style.opacity = t > 0.86 ? String(1 - (t - 0.86) / 0.14) : "1";
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    root.remove();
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
    if (reduce) return crossfade("#05070d", 280);
    await loadMini();
    const live = document.getElementById("mini");
    if (live) live.hidden = true;
    const root = overlay();
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    const sprite = document.createElement("canvas");
    sprite.width = 61;
    sprite.height = 46;
    const ac = skippable(root);
    const start = performance.now();
    const dur = 860;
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
        const pressed = t > 0.42;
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
        if (t > 0.58) {
          const p = (t - 0.58) / 0.42;
          const eased = 1 - Math.pow(1 - p, 3);
          g.fillStyle = "#000";
          g.fillRect(0, 0, w, h);
          const line = Math.max(3, h * eased);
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
    const root = overlay();
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    const ac = skippable(root);
    const start = performance.now();
    const dur = reduce ? 240 : 560;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.fillStyle = "#000";
        g.fillRect(0, 0, w, h);
        const open = reduce ? t : Math.min(1, t / 0.62);
        const eased = 1 - Math.pow(1 - open, 2);
        const line = Math.max(3, h * eased);
        g.fillStyle = "#0a1124";
        g.fillRect(0, (h - line) / 2, w, line);
        if (!reduce) {
          g.fillStyle = "rgba(239, 232, 216, 0.1)";
          for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
          g.fillStyle = "rgba(255, 248, 234, " + (0.55 * (1 - t)) + ")";
          g.fillRect(0, h / 2 - 1, w, 2);
        }
        canvas.style.opacity = t > 0.7 ? String(1 - (t - 0.7) / 0.3) : "1";
        if (t < 1 && !ac.signal.aborted) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    root.remove();
  }

  async function doorExit(link) {
    const door = link.closest(".door") || link;
    const sales = link.dataset.pageLink === "sales";
    if (reduce) return crossfade(sales ? "#f3eee6" : "#0a1124", 280);
    const rect = door.getBoundingClientRect();
    const ghost = door.cloneNode(true);
    ghost.removeAttribute("href");
    ghost.classList.add("door-ghost");
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    ghost.style.width = rect.width + "px";
    ghost.style.height = rect.height + "px";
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
    await wait(640);
    ghost.remove();
  }

  async function doorEnter(kind) {
    const color = kind === "door-sales" ? "#f3eee6" : "#0a1124";
    const root = overlay();
    const canvas = root.querySelector("canvas");
    const { g, w, h } = fit(canvas);
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
    const start = performance.now();
    const dur = reduce ? 220 : 280;
    await new Promise((resolve) => {
      const frame = (now) => {
        const t = Math.min(1, (now - start) / dur);
        g.clearRect(0, 0, w, h);
        g.globalAlpha = 1 - t;
        g.fillStyle = color;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = 1;
        if (t < 1) requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });
    root.remove();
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
    const run = kind === "door-sales" || kind === "door-dev"
      ? doorExit(link)
      : kind === "pixel"
        ? pixelExit()
        : kind === "power"
          ? powerExit()
          : crossfade("#0a1124", 240);
    run.then(() => {
      writeHandoff(kind);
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
    try {
      if (handoff.kind === "pixel" && page === "sales") await pixelEnter();
      else if (handoff.kind === "power" && page === "dev") await powerEnter();
      else if (handoff.kind === "door-sales" || handoff.kind === "door-dev") await doorEnter(handoff.kind);
      else {
        const root = document.getElementById("passage");
        if (root) root.remove();
      }
    } finally {
      clearHandoff();
      const root = document.getElementById("passage");
      if (root) root.remove();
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
