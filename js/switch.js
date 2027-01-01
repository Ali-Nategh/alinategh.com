/* switch.js — the transitions between the developer site, the sales page and the welcome doors.
   Each trip has two halves: the page you leave plays "out" and ends fully covered, then the page you
   land on starts covered (see the tiny inline script in each page's head) and plays "in".

   Styles
     pixel    developer → sales: a pixel $ appears, then the pixels die to black and the sales page dissolves in
     boot     sales → developer: mini Ali presses the power button and the developer site switches on like a CRT
     curtain  a sheet of the next page's colour rises over the screen, then lifts off the new one
     expand   the thing you clicked grows to fill the screen in the next page's colour
     fade     used when the visitor prefers reduced motion

   Try any style on any link with ?transition=curtain (or pixel, boot, expand) on the address,
   or localStorage "an.transition". Plain browser JavaScript, no build step. */
(() => {
  "use strict";
  const html = document.documentElement;
  const KEY = "an.switch";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STYLES = ["pixel", "boot", "curtain", "expand", "fade"];

  const pageOf = (path) => (/^\/sales(\/|$)/.test(path) ? "sales" : /^\/welcome(\/|$)/.test(path) ? "welcome" : "dev");
  const here = pageOf(location.pathname);

  /* the developer site's colours follow the visitor's theme, so it leaves them where the other pages can read them */
  /* the sales page's finish (navy and brass by default) decides its colours */
  const FINISHES = { night: { bg: "#171715", accent: "#ffb03a" }, navy: { bg: "#0f1522", accent: "#c9a45c" }, sage: { bg: "#151816", accent: "#a3c2a0" }, slate: { bg: "#14171b", accent: "#9cc3e0" }, ivory: { bg: "#f3f0e8", accent: "#7d2a33" } };
  const salesColors = () => { let f = "navy"; try { f = localStorage.getItem("an.salesTheme") || f; } catch {} return FINISHES[f] || FINISHES.navy; };
  function devColors() {
    /* pages that load palettes.css (the developer site, the welcome doors) know the theme's colours themselves */
    const live = getComputedStyle(html).getPropertyValue("--bg-1").trim();
    if (live) { const cs = getComputedStyle(html), v = (n) => cs.getPropertyValue(n).trim(); return { bg: live, bg0: v("--bg-0"), accent: v("--accent"), text: v("--text") }; }
    try { return Object.assign({ bg: "#0a1124", bg0: "#04070f", accent: "#e2b25a", text: "#efe8d8" }, JSON.parse(localStorage.getItem("an.devcolors") || "{}")); }
    catch { return { bg: "#0a1124", bg0: "#04070f", accent: "#e2b25a", text: "#efe8d8" }; }
  }
  function saveDevColors() {
    const cs = getComputedStyle(html), v = (n) => cs.getPropertyValue(n).trim();
    const c = { bg: v("--bg-1"), bg0: v("--bg-0"), accent: v("--accent"), text: v("--text") };
    if (c.bg) try { localStorage.setItem("an.devcolors", JSON.stringify(c)); } catch {}
  }
  if (here === "dev") {
    saveDevColors();
    new MutationObserver(saveDevColors).observe(html, { attributes: true, attributeFilter: ["data-palette"] });
  }
  const colorOf = (page) => (page === "sales" ? salesColors().bg : devColors().bg);

  function chosen(to, forced) {
    if (reduce) return "fade";
    let o = new URLSearchParams(location.search).get("transition");
    if (!o) try { o = localStorage.getItem("an.transition"); } catch {}
    if (o && STYLES.includes(o)) return o;
    if (forced && STYLES.includes(forced)) return forced;
    if (to === "sales") return "pixel";
    if (here === "sales" && to === "dev") return "boot";
    return "curtain";
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const layer = (cls, css) => {
    const el = document.createElement("div");
    el.className = "sw-layer " + (cls || "");
    if (css) Object.assign(el.style, css);
    document.body.appendChild(el);
    return el;
  };
  const canvasLayer = () => {
    const cv = document.createElement("canvas");
    cv.className = "sw-layer sw-canvas";
    const dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(innerWidth * dpr);
    cv.height = Math.round(innerHeight * dpr);
    document.body.appendChild(cv);
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [cv, g];
  };
  const ease = (k) => 1 - Math.pow(1 - k, 3);
  const frame = () => new Promise(requestAnimationFrame);

  /* a grid of square cells over the viewport; the $ is drawn once and sampled into cells */
  function grid() {
    const W = innerWidth, H = innerHeight;
    const c = Math.max(10, Math.round(Math.min(W, H) / 46));
    const cols = Math.ceil(W / c), rows = Math.ceil(H / c);
    return { W, H, c, cols, rows };
  }
  function dollarCells(G) {
    const o = document.createElement("canvas");
    o.width = G.cols; o.height = G.rows;
    const x = o.getContext("2d");
    x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    const size = Math.floor(G.rows * 0.78);
    x.font = `800 ${size}px "Archivo", "IBM Plex Mono", Arial, sans-serif`;
    x.fillText("$", G.cols / 2, G.rows / 2 + size * 0.04);
    const d = x.getImageData(0, 0, G.cols, G.rows).data, out = new Set();
    for (let j = 0; j < G.rows; j++) for (let i = 0; i < G.cols; i++) if (d[(j * G.cols + i) * 4 + 3] > 110) out.add(j * G.cols + i);
    return out;
  }

  /* ---------- out halves: end with the screen fully covered ---------- */
  const OUT = {
    async pixel() {
      const G = grid(), $ = dollarCells(G), dev = devColors();
      const [cv, g] = canvasLayer();
      const cx = G.cols / 2, cy = G.rows / 2, maxD = Math.hypot(cx, cy);
      const cells = [];
      for (let j = 0; j < G.rows; j++) for (let i = 0; i < G.cols; i++) {
        const k = j * G.cols + i, inD = $.has(k);
        cells.push({ i, j, inD, on: inD ? Math.random() * 420 : 0, die: 620 + (Math.hypot(i - cx, j - cy) / maxD) * 620 + Math.random() * 260 + (inD ? 260 : 0) });
      }
      const t0 = performance.now(), END = 1700;
      for (;;) {
        const t = performance.now() - t0;
        g.clearRect(0, 0, G.W, G.H);
        g.fillStyle = "rgba(4,5,8," + Math.min(0.35, t / 1200).toFixed(3) + ")";
        g.fillRect(0, 0, G.W, G.H);
        for (const p of cells) {
          const x = p.i * G.c, y = p.j * G.c;
          if (t >= p.die) { g.fillStyle = "#050505"; g.fillRect(x, y, G.c + 0.5, G.c + 0.5); continue; }
          if (p.inD && t >= p.on) {
            const k = Math.min(1, (t - p.on) / 140), s = G.c * (0.35 + 0.65 * ease(k));
            g.fillStyle = k < 1 ? "#fff6dc" : dev.accent;
            g.fillRect(x + (G.c - s) / 2, y + (G.c - s) / 2, s - 1, s - 1);
          }
          if (t >= p.die - 90) { g.fillStyle = "rgba(5,5,5,.55)"; g.fillRect(x, y, G.c, G.c); }
        }
        if (t >= END) break;
        await frame();
      }
      return { cover: "#050505" };
    },

    async boot(from) {
      /* the power panel: a dimmed page, a small console with a power key, and mini Ali to press it */
      const dim = layer("sw-dim");
      const panel = layer("sw-power");
      panel.innerHTML = '<div class="sw-power-card"><div class="sw-screen"><span class="sw-screen-line"></span></div><div class="sw-power-row"><span class="sw-power-label">DEV MODE</span><button class="sw-power-key" type="button" tabindex="-1" aria-hidden="true"><i></i></button></div><div class="sw-lane"></div></div>';
      const lane = panel.querySelector(".sw-lane"), key = panel.querySelector(".sw-power-key"), card = panel.querySelector(".sw-power-card");
      await frame();
      dim.classList.add("is-on"); card.classList.add("is-on");
      const mini = window.miniAli && document.getElementById("mini") && !document.getElementById("mini").hidden ? window.miniAli : null;
      if (mini) { html.classList.add("sw-booting"); await sleep(260); mini.lane(lane); await sleep(520); mini.wave(); await sleep(420); }
      else await sleep(520);
      key.classList.add("is-down");
      await sleep(160);
      card.classList.add("is-live");
      await sleep(380);
      /* the console screen swallows the page */
      const r = card.querySelector(".sw-screen").getBoundingClientRect();
      const blk = layer("sw-black");
      blk.style.clipPath = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 10px)`;
      await blk.animate([{ clipPath: blk.style.clipPath }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 520, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished;
      if (mini) mini.lane(null);
      return { cover: "#000" };
    },

    async curtain(from, to) {
      const sheet = layer("sw-sheet", { background: colorOf(to) });
      await sheet.animate([{ transform: "translateY(100%)" }, { transform: "translateY(0)" }], { duration: 620, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" }).finished;
      return { cover: colorOf(to) };
    },

    async expand(from, to) {
      const r = from && from.getBoundingClientRect ? from.getBoundingClientRect() : { left: innerWidth / 2 - 30, top: innerHeight / 2 - 30, right: innerWidth / 2 + 30, bottom: innerHeight / 2 + 30 };
      const radius = from ? parseFloat(getComputedStyle(from).borderRadius) || 0 : 30;
      const box = layer("sw-sheet", { background: colorOf(to) });
      const start = `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${radius}px)`;
      await box.animate([{ clipPath: start }, { clipPath: "inset(0px 0px 0px 0px round 0px)" }], { duration: 700, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" }).finished;
      return { cover: colorOf(to) };
    },

    async fade(from, to) {
      const sheet = layer("sw-sheet", { background: colorOf(to) });
      await sheet.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: "forwards" }).finished;
      return { cover: colorOf(to) };
    },
  };

  /* ---------- in halves: start covered, end with the page showing ---------- */
  const IN = {
    async pixel(cover) {
      const G = grid();
      const [cv, g] = canvasLayer();
      const cells = [];
      for (let j = 0; j < G.rows; j++) for (let i = 0; i < G.cols; i++) cells.push({ i, j, off: 80 + Math.random() * 760, flash: Math.random() < 0.12 });
      uncover();
      const flashC = salesColors().accent;
      const t0 = performance.now(), END = 980;
      for (;;) {
        const t = performance.now() - t0;
        g.clearRect(0, 0, G.W, G.H);
        for (const p of cells) {
          if (t >= p.off + 90) continue;
          const x = p.i * G.c, y = p.j * G.c;
          g.fillStyle = p.flash && t >= p.off ? flashC : cover || "#050505";
          g.fillRect(x, y, G.c + 0.5, G.c + 0.5);
        }
        if (t >= END) break;
        await frame();
      }
      cv.remove();
    },

    async boot(cover) {
      /* CRT power-on: a bright line in the middle opens into the picture */
      const top = layer("sw-half sw-half-top", { background: "#000" });
      const bot = layer("sw-half sw-half-bot", { background: "#000" });
      const line = layer("sw-crt-line");
      const text = layer("sw-boot-text");
      text.textContent = "ali@dev:~$ startx";
      uncover();
      await sleep(260);
      text.remove();
      await line.animate([{ transform: "scaleX(0)", opacity: 1 }, { transform: "scaleX(1)", opacity: 1 }], { duration: 220, easing: "cubic-bezier(.2,.8,.2,1)", fill: "forwards" }).finished;
      const o = { duration: 520, easing: "cubic-bezier(.7,0,.2,1)", fill: "forwards" };
      await Promise.all([
        top.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], o).finished,
        bot.animate([{ transform: "translateY(0)" }, { transform: "translateY(100%)" }], o).finished,
        line.animate([{ opacity: 1, transform: "scaleX(1) scaleY(1)" }, { opacity: 0, transform: "scaleX(1) scaleY(18)" }], { duration: 420, easing: "ease-out", fill: "forwards" }).finished,
      ]);
      [top, bot, line].forEach((e) => e.remove());
    },

    async curtain(cover) {
      const sheet = layer("sw-sheet", { background: cover });
      uncover();
      await sheet.animate([{ transform: "translateY(0)" }, { transform: "translateY(-100%)" }], { duration: 700, delay: 80, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" }).finished;
      sheet.remove();
    },

    async expand(cover) {
      const sheet = layer("sw-sheet", { background: cover });
      uncover();
      await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 420, easing: "ease-out", fill: "forwards" }).finished;
      sheet.remove();
    },

    async fade(cover) {
      const sheet = layer("sw-sheet", { background: cover });
      uncover();
      await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: "forwards" }).finished;
      sheet.remove();
    },
  };

  function uncover() { html.classList.remove("sw-in"); html.style.removeProperty("--sw-cover"); }

  let busy = false;
  async function go(url, opts = {}) {
    if (busy) return;
    const u = new URL(url, location.href);
    const to = pageOf(u.pathname);
    const style = chosen(to, opts.style);
    const carry = new URLSearchParams(location.search).get("transition");
    if (carry && !u.searchParams.has("transition")) u.searchParams.set("transition", carry);
    busy = true;
    let res = { cover: colorOf(to) };
    try { res = (await OUT[style](opts.from || null, to)) || res; } catch {}
    try { sessionStorage.setItem(KEY, JSON.stringify({ style, cover: res.cover, t: Date.now() })); } catch {}
    location.href = u.href;
  }

  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest("a[data-switch]");
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    go(a.href, { from: a.dataset.switchFrom ? a.closest(a.dataset.switchFrom) || a : a, style: a.dataset.transition });
  });

  /* landing: the head script already covered the page if we arrived through a switch */
  async function land() {
    let s = null;
    try { s = JSON.parse(sessionStorage.getItem(KEY) || "null"); sessionStorage.removeItem(KEY); } catch {}
    if (!s || Date.now() - s.t > 6000 || !IN[s.style]) { uncover(); return; }
    try { await IN[s.style](s.cover); } catch { uncover(); }
  }
  if (html.classList.contains("sw-in")) {
    if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => requestAnimationFrame(land));
    else requestAnimationFrame(land);
  }

  /* coming back with the browser's back button: clear anything left over from leaving */
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    busy = false;
    document.querySelectorAll(".sw-layer").forEach((el) => el.remove());
    if (window.miniAli) try { window.miniAli.lane(null); } catch {}
    uncover();
  });

  window.siteSwitch = { go, styles: STYLES.slice() };
})();
