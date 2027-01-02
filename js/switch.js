/* switch.js — the transitions between the developer site, the sales page and the welcome doors.
   Each trip has two halves: the page you leave plays "out" and ends fully covered, then the page you
   land on starts covered (see the tiny inline script in each page's head) and plays "in".

   Styles
     sign     developer → sales: a pen signs "Ali Nategh" on the page, sweeps up to the margin, then glides down it,
              tearing the page off along the line; the torn sheet is carried away and the sales page is underneath
     pixel    a pixel $ appears, then the pixels die to black and the sales page dissolves in
     boot     sales → developer: mini Ali presses the power button and the developer site switches on like a CRT
     curtain  a sheet of the next page's colour rises over the screen, then lifts off the new one
     expand   the thing you clicked grows to fill the screen in the next page's colour
     fade     used when the visitor prefers reduced motion

   Try any style on any link with ?transition=curtain (or sign, pixel, boot, expand) on the address,
   or localStorage "an.transition". Plain browser JavaScript, no build step. */
(() => {
  "use strict";
  const html = document.documentElement;
  const KEY = "an.switch";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STYLES = ["sign", "pixel", "boot", "curtain", "expand", "fade"];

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
    if (to === "sales") return "sign";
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
  /* js/realism.js (the ink, the hand and the paper physics for "sign"), fetched the first time it's needed */
  const BASE = (document.currentScript && document.currentScript.src) || location.href;
  let realP = null;
  const real = () => realP || (realP = new Promise((res) => {
    if (window.swReal) return res(window.swReal);
    const s = document.createElement("script"); s.src = new URL("realism.js", BASE).href; s.async = true;
    s.onload = () => res(window.swReal || null); s.onerror = () => res(null);
    document.head.appendChild(s); setTimeout(() => res(window.swReal || null), 2500);
  }));
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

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

  /* ---------- the pen and the signature, for "sign" ---------- */
  /* "Ali Nategh" as single strokes in writing order (slanted, smoothed Hershey script), in a SIG.w × SIG.h box */
  const SIG = {"w": 437, "h": 138, "paths": ["M8.0 71.6C9.1 71.1 11.7 70.6 14.7 68.6C17.6 66.6 21.8 63.1 25.6 59.5C29.3 56.0 32.4 52.9 37.1 47.4C41.7 41.8 48.6 32.7 53.5 26.2C58.3 19.6 66.2 0.4 66.2 8.0C66.2 15.6 55.8 62.5 53.5 71.6C51.1 80.7 53.2 65.6 52.2 62.5C51.3 59.5 49.5 56.0 48.0 53.5C46.5 50.9 45.3 49.4 43.2 47.4C41.0 45.4 37.6 42.3 35.3 41.3C32.9 40.3 30.8 40.8 29.2 41.3C27.6 41.8 26.4 42.8 25.6 44.4C24.8 45.9 24.3 48.4 24.4 50.4C24.5 52.4 25.1 54.5 26.2 56.5C27.3 58.5 28.9 60.5 31.0 62.5C33.2 64.6 36.2 67.1 38.9 68.6C41.6 70.1 43.5 71.1 47.4 71.6C51.3 72.1 60.0 71.6 62.5 71.6", "M71.6 56.5C72.9 55.0 76.2 51.4 79.5 47.4C82.8 43.4 88.9 35.8 91.6 32.2C94.4 28.7 94.4 28.7 95.9 26.2C97.4 23.7 99.7 19.6 100.7 17.1C101.7 14.6 102.1 12.5 101.9 11.0C101.7 9.5 101.0 8.0 99.5 8.0C98.0 8.0 94.7 9.5 92.8 11.0C91.0 12.5 90.2 14.1 88.6 17.1C87.0 20.1 85.3 23.7 83.2 29.2C81.0 34.8 77.7 43.9 75.9 50.4C74.1 57.0 72.4 65.1 72.2 68.6C72.0 72.1 73.8 71.1 74.7 71.6C75.6 72.1 76.1 72.1 77.7 71.6C79.3 71.1 82.6 69.6 84.4 68.6C86.1 67.6 86.1 67.6 88.0 65.6C89.9 63.6 94.6 58.0 95.9 56.5", "M111.4 30.4l.6 -.4", "M95.9 56.5C97.3 54.5 104.6 43.4 104.4 44.4C104.2 45.4 96.5 58.5 94.7 62.5C92.8 66.6 93.3 67.1 93.5 68.6C93.7 70.1 95.0 71.1 95.9 71.6C96.8 72.1 97.3 72.1 98.9 71.6C100.5 71.1 103.9 69.6 105.6 68.6C107.3 67.6 107.3 67.6 109.2 65.6C111.1 63.6 115.8 58.0 117.1 56.5", "M155.6 29.2C154.7 28.7 151.4 27.7 150.2 26.2C149.0 24.7 148.6 21.6 148.4 20.1C148.2 18.6 148.2 18.6 149.0 17.1C149.8 15.6 151.4 12.5 153.2 11.0C155.0 9.5 158.3 8.5 159.9 8.0C161.5 7.5 161.5 7.5 162.9 8.0C164.3 8.5 167.2 9.5 168.4 11.0C169.6 12.5 170.1 15.1 170.2 17.1C170.3 19.1 170.2 19.6 169.0 23.2C167.8 26.7 164.8 33.8 162.9 38.3C161.0 42.8 160.1 44.9 157.5 50.4C154.8 56.0 148.9 68.1 147.2 71.6", "M157.5 50.4C159.8 46.4 167.7 32.2 171.4 26.2C175.1 20.1 177.9 16.6 179.9 14.1C181.9 11.5 181.8 12.0 183.5 11.0C185.2 10.0 188.1 8.5 190.2 8.0C192.3 7.5 194.3 7.5 196.2 8.0C198.2 8.5 200.5 9.5 201.7 11.0C202.9 12.5 203.4 15.1 203.5 17.1C203.6 19.1 203.5 19.6 202.3 23.2C201.1 26.7 199.0 32.2 196.2 38.3C193.5 44.4 188.0 54.5 185.9 59.5C183.9 64.6 184.0 66.6 184.1 68.6C184.2 70.6 185.6 71.1 186.5 71.6C187.5 72.1 188.0 72.1 189.6 71.6C191.2 71.1 194.5 69.6 196.2 68.6C198.0 67.6 198.0 67.6 199.9 65.6C201.8 63.6 206.4 58.0 207.8 56.5", "M235.6 53.5C235.3 52.4 235.0 48.9 233.8 47.4C232.6 45.9 230.3 44.9 228.4 44.4C226.4 43.9 224.4 43.9 222.3 44.4C220.2 44.9 217.4 46.4 215.6 47.4C213.9 48.4 213.3 48.9 212.0 50.4C210.7 51.9 208.7 54.5 207.8 56.5C206.8 58.5 206.4 60.5 206.5 62.5C206.6 64.6 207.2 67.1 208.4 68.6C209.6 70.1 211.9 71.1 213.8 71.6C215.7 72.1 217.8 72.1 219.9 71.6C222.0 71.1 224.7 70.1 226.5 68.6C228.4 67.1 228.5 66.6 230.8 62.5C233.1 58.5 239.9 44.9 240.5 44.4C241.1 43.9 235.7 55.5 234.4 59.5C233.1 63.6 232.5 66.6 232.6 68.6C232.7 70.6 234.1 71.1 235.0 71.6C235.9 72.1 236.4 72.1 238.1 71.6C239.7 71.1 243.0 69.6 244.7 68.6C246.4 67.6 246.4 67.6 248.4 65.6C250.3 63.6 254.9 58.0 256.2 56.5", "M256.2 56.5C257.6 55.0 261.4 50.9 264.1 47.4C266.8 43.9 271.2 37.3 272.6 35.3", "M287.2 8.0C282.3 17.1 263.1 52.4 258.1 62.5C253.0 72.6 256.6 67.1 256.8 68.6C257.1 70.1 257.9 71.1 259.3 71.6C260.7 72.1 263.2 72.1 265.3 71.6C267.5 71.1 270.3 69.6 272.0 68.6C273.7 67.6 273.7 67.6 275.6 65.6C277.6 63.6 282.2 58.0 283.5 56.5", "M264.1 32.2C267.7 32.2 281.8 32.2 285.3 32.2", "M284.7 65.6C285.8 65.1 289.7 63.6 291.4 62.5C293.1 61.5 293.7 61.0 295.0 59.5C296.3 58.0 298.4 55.5 299.3 53.5C300.2 51.4 300.7 48.9 300.5 47.4C300.3 45.9 299.0 44.9 298.1 44.4C297.2 43.9 296.6 43.9 295.0 44.4C293.4 44.9 290.2 45.9 288.4 47.4C286.5 48.9 285.1 50.9 284.1 53.5C283.1 56.0 282.3 60.0 282.3 62.5C282.3 65.1 282.9 67.1 284.1 68.6C285.3 70.1 287.7 71.1 289.6 71.6C291.5 72.1 293.5 72.1 295.6 71.6C297.8 71.1 300.6 69.6 302.3 68.6C304.0 67.6 304.0 67.6 305.9 65.6C307.9 63.6 312.5 58.0 313.8 56.5", "M341.7 53.5C341.4 52.4 341.1 48.9 339.9 47.4C338.7 45.9 336.3 44.9 334.4 44.4C332.5 43.9 330.5 43.9 328.4 44.4C326.2 44.9 323.4 46.4 321.7 47.4C320.0 48.4 319.4 48.9 318.1 50.4C316.7 51.9 314.7 54.5 313.8 56.5C312.9 58.5 312.5 60.5 312.6 62.5C312.7 64.6 313.2 67.1 314.4 68.6C315.6 70.1 318.0 71.1 319.9 71.6C321.8 72.1 323.8 72.1 325.9 71.6C328.1 71.1 330.9 69.6 332.6 68.6C334.3 67.6 335.6 66.1 336.2 65.6", "M346.5 44.4C344.8 47.9 341.1 56.5 336.2 65.6C331.4 74.7 321.3 92.3 317.5 98.9C313.6 105.5 315.0 103.5 313.2 105.0C311.4 106.5 308.1 108.0 306.5 108.0C305.0 108.0 304.3 106.5 304.1 105.0C303.9 103.5 304.3 101.4 305.3 98.9C306.3 96.4 307.6 92.8 310.2 89.8C312.8 86.8 317.6 83.3 321.1 80.7C324.6 78.2 328.6 76.2 331.4 74.7C334.2 73.2 335.2 73.2 338.1 71.6C340.9 70.1 344.8 68.1 348.4 65.6C351.9 63.1 357.5 58.0 359.3 56.5", "M359.3 56.5C360.6 55.0 363.8 51.4 367.2 47.4C370.5 43.4 376.5 35.8 379.3 32.2C382.0 28.7 382.0 28.7 383.5 26.2C385.0 23.7 387.4 19.6 388.4 17.1C389.4 14.6 389.8 12.5 389.6 11.0C389.4 9.5 388.7 8.0 387.2 8.0C385.6 8.0 382.3 9.5 380.5 11.0C378.7 12.5 377.9 14.1 376.2 17.1C374.6 20.1 372.8 24.2 370.8 29.2C368.8 34.3 366.5 40.3 364.1 47.4C361.7 54.5 357.6 67.6 356.2 71.6", "M356.2 71.6C357.1 70.1 359.6 65.1 361.1 62.5C362.6 60.0 363.3 59.0 365.3 56.5C367.4 54.0 370.8 49.4 373.2 47.4C375.6 45.4 377.8 44.9 379.9 44.4C382.0 43.9 384.5 43.9 385.9 44.4C387.4 44.9 388.2 45.9 388.4 47.4C388.6 48.9 388.2 50.9 387.2 53.5C386.1 56.0 383.3 60.0 382.3 62.5C381.3 65.1 380.9 67.1 381.1 68.6C381.3 70.1 382.6 71.1 383.5 71.6C384.4 72.1 384.9 72.1 386.5 71.6C388.2 71.1 391.5 69.6 393.2 68.6C394.9 67.6 394.9 67.6 396.8 65.6C398.8 63.6 403.4 58.0 404.7 56.5"]};
  const NS = "http://www.w3.org/2000/svg";
  const PEN = '<svg viewBox="0 0 38 236"><defs><linearGradient id="swPb" x1="0" x2="1"><stop offset="0" stop-color="#050506"/><stop offset=".32" stop-color="#2a2b31"/><stop offset=".45" stop-color="#5a5c66"/><stop offset=".6" stop-color="#1b1c21"/><stop offset="1" stop-color="#050506"/></linearGradient><linearGradient id="swPg" x1="0" x2="1"><stop offset="0" stop-color="#7a5d2a"/><stop offset=".45" stop-color="#f1d99a"/><stop offset=".6" stop-color="#c9a45c"/><stop offset="1" stop-color="#6a4f22"/></linearGradient></defs><path d="M19 236 L12.5 204 Q19 199 25.5 204 Z" fill="url(#swPg)"/><path d="M19 234 L19 214" stroke="#3a2a10" stroke-width=".8"/><path d="M11 204 L27 204 L28 176 L10 176 Z" fill="url(#swPb)"/><rect x="9.5" y="170" width="19" height="6" rx="1" fill="url(#swPg)"/><rect x="9" y="22" width="20" height="148" rx="3" fill="url(#swPb)"/><rect x="9" y="58" width="20" height="4" fill="url(#swPg)"/><path d="M26 24 L26.5 92 Q26.7 100 25 102 L24.4 30 Z" fill="url(#swPg)"/><path d="M9 22 Q9 4 19 2 Q29 4 29 22 Z" fill="url(#swPb)"/></svg>';
  /* the ink is the sales page's accent, in whichever finish the visitor picked (ivory's oxblood, lightened to read on a dark page) */
  const INKS = { navy: "#d4b06a", night: "#ffb03a", sage: "#b0cdab", slate: "#a8cde8", ivory: "#d27a84" };
  const inkColor = () => { let f = "navy"; try { f = localStorage.getItem("an.salesTheme") || f; } catch {} return INKS[f] || INKS.navy; };
  const inOut = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  /* a tween that a click can finish at once */
  let skipped = false;
  const tween = (ms, fn, e = ease) => new Promise((res) => {
    const t0 = performance.now();
    (function step(n) { const k = skipped ? 1 : Math.min(1, (n - t0) / ms); fn(e(k)); k < 1 ? requestAnimationFrame(step) : res(); })(t0);
  });
  const attrs = (el, o) => { for (const k in o) el.setAttribute(k, o[k]); return el; };
  function makePen() {
    const pen = layer("sw-pen"); pen.innerHTML = PEN;
    pen.tilt = 32;
    pen.at = (x, y, lift = 0) => { pen.style.transform = `translate(${x}px, ${y - lift * 14}px) rotate(${pen.tilt}deg)`; pen.style.setProperty("--sx", 5 + lift * 14 + "px"); pen.style.setProperty("--sy", 8 + lift * 20 + "px"); pen.x = x; pen.y = y; };
    pen.travel = async (x, y, ms, lift = 1) => { const x0 = pen.x, y0 = pen.y; await tween(ms, (k) => pen.at(x0 + (x - x0) * k, y0 + (y - y0) * k, lift * Math.sin(k * Math.PI)), inOut); };
    return pen;
  }
  /* a point along an SVG path, on screen (through any scaling of the svg) */
  function screenPt(path, len) {
    const m = path.getScreenCTM(), pt = path.getPointAtLength(len);
    return [m.a * pt.x + m.c * pt.y + m.e, m.b * pt.x + m.d * pt.y + m.f];
  }
  async function write(pen, paths, pxPerSec) {
    for (const p of paths) {
      const L = p.getTotalLength(), [sx, sy] = screenPt(p, 0);
      const hop = Math.hypot(sx - pen.x, sy - pen.y);
      if (hop > 2) await pen.travel(sx, sy, 30 + hop / 6, 0.6);
      const m = p.getScreenCTM(), sc = Math.hypot(m.a, m.b);
      p.style.strokeDasharray = L; p.style.strokeDashoffset = L; p.style.opacity = 1;
      await tween(Math.max(60, ((L * sc) / pxPerSec) * 1000), (k) => { p.style.strokeDashoffset = L * (1 - k); const [x, y] = screenPt(p, L * k); pen.at(x, y); }, (k) => k);
    }
  }

  /* a click or key press finishes the running transition at once (and never reaches a link underneath) */
  function skippable() {
    skipped = false;
    const shield = layer("sw-shield");
    const skip = () => { skipped = true; };
    addEventListener("pointerdown", skip); addEventListener("keydown", skip);
    return () => { removeEventListener("pointerdown", skip); removeEventListener("keydown", skip); setTimeout(() => shield.remove(), skipped ? 450 : 0); };
  }
  const wait = (ms) => new Promise((r) => { const t0 = performance.now(); (function s() { skipped || performance.now() - t0 >= ms ? r() : requestAnimationFrame(s); })(); });
  /* the sales page's notepad margin, where the tear runs (css/sales.css: --mx) */
  const salesMargin = (W) => (W <= 560 ? 10 : Math.max(Math.min(32, 10 + (W - 560) * 0.11), (W - 1240) / 2 - 28));
  /* view transitions carry a snapshot of the old page to the new one (Chrome, Edge, Safari 18.2+) */
  /* a ragged tear down the margin, as clip paths for the torn sheet (right) and the stub (left) */
  function tearPoints(W, H, M) {
    const pts = []; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let y = -10; y <= H + 10; y += 9) pts.push([M + (rnd() - 0.5) * 6 + Math.sin(y / 31) * 1.4, y]);
    const poly = (list) => list.map(([x, y]) => `${x.toFixed(1)}px ${y}px`).join(",");
    return { pts, sheetClip: `polygon(${poly([...pts].reverse())}, ${W + 40}px -20px, ${W + 40}px ${H + 20}px)`, stubClip: `polygon(-20px -20px, ${poly(pts)}, -20px ${H + 20}px)` };
  }
  const stubPeel = (k, M, H) => `translate(${(-(M + 60) * k * k).toFixed(1)}px, ${(-H * 0.1 * k).toFixed(1)}px) rotate(${(-12 * k * k).toFixed(2)}deg)`;
  const inkPath = (d, w = "2.4") => attrs(document.createElementNS(NS, "path"), { d, fill: "none", stroke: inkColor(), "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round" });
  const hidePath = (p, shown) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = shown ? 0 : L; return p; };
  function drawSignature(svg, W, H, shown) {
    const sw = Math.min(W * 0.78, 760), sh = (sw * SIG.h) / SIG.w, sx = sw / SIG.w, x0 = (W - sw) / 2, y0 = H * 0.42 - sh / 2;
    const g = attrs(document.createElementNS(NS, "g"), { class: "sw-sig", transform: `translate(${x0} ${y0}) scale(${sx})` });
    svg.appendChild(g);
    SIG.paths.forEach((d) => { const p = inkPath(d, (2.6 / sx).toFixed(3)); g.appendChild(p); p.style.opacity = shown ? 1 : 0; if (shown) hidePath(p, true); });
  }
  const swoopD = (ex, ey, W, H, M) => `M${ex} ${ey} C${ex + 40} ${ey + 30} ${W * 0.55} ${H * 0.9} ${W * 0.3} ${H * 0.66} S ${M + 20} ${H * 0.08} ${M} ${H * 0.05}`;
  function drawSwoop(svg, ex, ey, W, H, M, shown) { return hidePath(svg.appendChild(inkPath(swoopD(ex, ey, W, H, M))), shown); }
  /* where the signature sits: centred, a little above the middle */
  const sigBox = (W, H) => { const sw = Math.min(W * 0.78, 760), s = sw / SIG.w; return { x0: (W - sw) / 2, y0: H * 0.42 - (SIG.h * s) / 2, s }; };
  /* the back of a sheet: the same paper, a shade lighter (or darker, for a light page) */
  function paperBack(c) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim()); if (!m) return "#2a3350";
    const v = [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)), lum = (0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]) / 255;
    const to = lum < 0.5 ? 255 : 0, k = lum < 0.5 ? 0.11 : 0.07;
    return "#" + v.map((x) => Math.round(x + (to - x) * k).toString(16).padStart(2, "0")).join("");
  }
  /* the torn paper edge: fibres along the tear on the sheet's side */
  function drawFibres(svg, tear, shown) {
    const fib = attrs(document.createElementNS(NS, "path"), { d: "M" + tear.pts.map(([x, y]) => `${(x + 1.6).toFixed(1)} ${y}`).join(" L"), fill: "none", stroke: "#e8e1cf", "stroke-width": "1.4", "stroke-linejoin": "round", opacity: ".7" });
    return hidePath(svg.appendChild(fib), shown);
  }

  /* ---------- out halves: end with the screen fully covered ---------- */
  const OUT = {
    /* the page fades to a clean sheet of its own colour; the pen writes on it on the other side */
    /* the pen signs the developer page itself (dimmed and blurred) and sweeps up to the notepad margin,
       while the page frosts over into a sheet of its own colour. That sheet, with the signature and the pen
       exactly where they are, is what the sales page shows first (a picture on the cover), so the hand-off
       is seamless; the tear happens there, with the sales page underneath */
    /* the real thing: a fountain pen writes the signature in ink (js/realism.js: an angled nib, a human pace, a
       hand that swings the barrel through each letter), sweeps up to the margin, and the frosted page, its
       ink and the pen are handed to the sales page as a picture */
    async sign(from, to) {
      const R = await real();
      if (!R) return OUT.signFlat(from, to);
      const W = innerWidth, H = innerHeight, M = salesMargin(W), bg = devColors().bg;
      const stop = skippable();
      const dim = layer("sw-sign-dim", { background: `color-mix(in srgb, ${bg} 45%, transparent)` });
      const halo = layer("sw-sign-halo"); halo.style.setProperty("--hy", (H * 0.42).toFixed(0) + "px");
      const inkL = layer("sw-fx"); const cv = document.createElement("canvas"); cv.className = "sw-ink"; inkL.appendChild(cv);
      const ink = new R.Ink(cv, { color: inkColor(), width: 3.1, nib: 40, skip: () => skipped });
      const pen = makePen(), hand = new R.Hand(pen, { lean: 30 });
      const b = sigBox(W, H), strokes = SIG.paths.map((d) => R.sample(d, b.x0, b.y0, b.s));
      try {
        halo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out", fill: "forwards" });
        await dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out", fill: "forwards" }).finished;
        hand.rest(W + 90, H + 170, 1); pen.style.opacity = 1;
        await hand.hop(strokes[0][0][0], strokes[0][0][1], 560, 1, () => skipped);
        await ink.strokes(strokes, hand, { vmax: 1900 });
        /* the flourish: one quick, lighter stroke up to the top of the margin, while the page frosts over */
        const sw = R.sample(swoopD(hand.x, hand.y, W, H, M), 0, 0, 1, 1.6);
        await ink.stroke(sw, hand, { vmax: 2500, pressure: 0.82, blob: false, progress: (k) => { dim.style.background = `color-mix(in srgb, ${bg} ${(45 + 55 * k * k).toFixed(1)}%, transparent)`; } });
        if (!skipped) await ink.settle(170);
      } finally { stop(); }
      dim.style.background = bg; ink.dry();
      /* the picture the sales page opens on: this sheet's ink, and the pen exactly as it is */
      const inkURL = cv.toDataURL("image/png"), p = hand.pose();
      const picture = `<svg xmlns="${NS}" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs><filter id="s" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="${p.shx.toFixed(1)}" dy="${p.shy.toFixed(1)}" stdDeviation="${(p.shb / 2).toFixed(1)}" flood-color="#000" flood-opacity=".45"/></filter></defs><image href="${inkURL}" xlink:href="${inkURL}" x="0" y="0" width="${W}" height="${H}"/><g filter="url(#s)"><g transform="translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${p.ang.toFixed(2)}) scale(${p.sx.toFixed(3)} ${p.sy.toFixed(3)})"><svg x="-19" y="-232" width="38" height="236" viewBox="0 0 38 236" overflow="visible">${PEN.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg></g></g></svg>`;
      ink.destroy();
      return { cover: bg, picture: "data:image/svg+xml," + encodeURIComponent(picture), ink: inkURL, hand: hand.state(), pen: [hand.x, hand.y, hand.angle], skip: skipped, W, H };
    },

    /* without js/realism.js: the same, drawn with SVG strokes */
    async signFlat(from, to) {
      const W = innerWidth, H = innerHeight, M = salesMargin(W), bg = devColors().bg;
      const stop = skippable();
      const dim = layer("sw-sign-dim", { background: `color-mix(in srgb, ${bg} 45%, transparent)` });
      /* a stronger blur in a soft band behind the signature, so the page's own "Ali Nategh" doesn't read through */
      const halo = layer("sw-sign-halo"); halo.style.setProperty("--hy", (H * 0.42).toFixed(0) + "px");
      const ink = attrs(document.createElementNS(NS, "svg"), { viewBox: `0 0 ${W} ${H}`, class: "sw-ink" }); const inkL = layer("sw-fx"); inkL.appendChild(ink);
      const pen = makePen();
      let swoop;
      try {
        halo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out", fill: "forwards" });
        await dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: "ease-out", fill: "forwards" }).finished;
        drawSignature(ink, W, H, false);
        const paths = [...ink.querySelectorAll(".sw-sig path")];
        const [x0, y0] = screenPt(paths[0], 0);
        pen.at(W + 60, H + 120, 1); pen.style.opacity = 1;
        await pen.travel(x0, y0, 420, 1);
        await write(pen, paths, 1400);
        swoop = drawSwoop(ink, pen.x, pen.y, W, H, M, false);
        const Ls = swoop.getTotalLength();
        await tween(900, (k) => {
          swoop.style.strokeDashoffset = Ls * (1 - k); const q = swoop.getPointAtLength(Ls * k); pen.tilt = 32 - 14 * k; pen.at(q.x, q.y);
          dim.style.background = `color-mix(in srgb, ${bg} ${(45 + 55 * k * k).toFixed(1)}%, transparent)`;
        }, inOut);
      } finally { stop(); }
      dim.style.background = bg;
      /* the picture the sales page opens on: this sheet, its ink, and the pen at the top of the margin */
      const picture = `<svg xmlns="${NS}" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${ink.innerHTML.replace(/ style="[^"]*"/g, "")}<g transform="translate(${pen.x} ${pen.y}) rotate(${pen.tilt})"><svg x="-19" y="-232" width="38" height="236" viewBox="0 0 38 236" overflow="visible">${PEN.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg></g></svg>`;
      return { cover: bg, picture: "data:image/svg+xml," + encodeURIComponent(picture), pen: [pen.x, pen.y, pen.tilt], skip: skipped, W, H };
    },


    /* the terminal: a window in the developer site's colours slides up, mini Ali sits down at his laptop, and
       the terminal types its way back to the developer site. The window then maximizes into the page (showing
       the real site when the server allows framing, otherwise a sheet of its colour). A click or key skips it. */
    async boot(from) {
      const W = innerWidth, H = innerHeight, dc = devColors();
      const stop = skippable();
      const dim = layer("sw-dim");
      const term = layer("sw-term");
      term.style.cssText += `;--t-bg:${dc.bg0 || "#04070f"};--t-bar:${dc.bg};--t-ac:${dc.accent};--t-fg:${dc.text || "#efe8d8"}`;
      term.innerHTML = '<div class="sw-term-win"><div class="sw-term-bar"><i></i><i></i><i></i><span>ali@portfolio — zsh</span></div><pre class="sw-term-body"><span class="l"><b>ali@sales</b>:<u>~</u>$ <span class="cmd"></span><span class="cur"></span></span></pre><div class="sw-term-lane"></div></div>';
      const win = term.querySelector(".sw-term-win"), body = term.querySelector(".sw-term-body"), cmd = term.querySelector(".cmd"), cur = term.querySelector(".cur"), lane = term.querySelector(".sw-term-lane");
      /* the developer site loads meanwhile, full size, for the last moment */
      const fly = layer("sw-fly"); fly.style.opacity = 0; fly.style.background = dc.bg;
      const frameEl = document.createElement("iframe");
      frameEl.src = "/"; frameEl.tabIndex = -1; frameEl.setAttribute("aria-hidden", "true"); frameEl.title = "";
      fly.appendChild(frameEl);
      const loaded = new Promise((r) => { frameEl.addEventListener("load", r, { once: true }); setTimeout(r, 3000); });
      const mini = window.miniAli && document.getElementById("mini") && !document.getElementById("mini").hidden ? window.miniAli : null;
      let framed = false;
      try {
        await frame();
        dim.classList.add("is-on"); term.classList.add("is-on");
        await wait(460);
        /* mini Ali walks over and sits on top of the window with his laptop */
        if (mini) { html.classList.add("sw-booting"); mini.lane(lane); wait(650).then(() => { if (!skipped) mini.do("coding"); }); }
        /* typing, with a human rhythm */
        const text = "cd ~/dev && ./start";
        for (const ch of text) { cmd.textContent += ch; await wait(ch === " " ? 95 : 42 + Math.random() * 46); }
        await wait(220);
        cur.remove();
        const lines = [`<span class="o">→</span> switching context: sales → dev`, `<span class="k">✓</span> projects, stack, studio`, `<span class="k">✓</span> mini Ali: back to coding`, `<b>ready.</b> opening ~/dev`];
        for (const l of lines) { const el = document.createElement("span"); el.className = "l"; el.innerHTML = l; body.appendChild(el); await wait(150); }
        await Promise.race([loaded, wait(skipped ? 0 : 1200)]);
        try { const d = frameEl.contentDocument; framed = !!(d && d.getElementById("topbar")); } catch {}
        if (!framed) frameEl.remove();
        await wait(220);
        /* the window maximizes into the page: the developer site shows through it as it grows */
        const r = win.getBoundingClientRect(), bar = term.querySelector(".sw-term-bar");
        win.classList.add("is-max");
        const ramp = (k, a0, a1) => Math.max(0, Math.min(1, (k - a0) / (a1 - a0)));
        await tween(680, (k) => {
          const x = r.left * (1 - k), y = r.top * (1 - k), w = r.width + (W - r.width) * k, h = r.height + (H - r.height) * k, rad = 14 * (1 - k);
          Object.assign(win.style, { position: "fixed", left: x + "px", top: y + "px", width: w + "px", height: h + "px", margin: 0, borderRadius: rad + "px" });
          body.style.opacity = String(1 - ramp(k, 0, 0.35));
          bar.style.opacity = String(1 - ramp(k, 0.35, 0.8));
          dim.style.opacity = String(1 - k);
          if (framed) { fly.style.clipPath = `inset(${y.toFixed(1)}px ${(W - x - w).toFixed(1)}px ${(H - y - h).toFixed(1)}px ${x.toFixed(1)}px round ${rad.toFixed(1)}px)`; fly.style.opacity = String(ramp(k, 0.2, 0.75)); }
          else win.style.background = `color-mix(in srgb, ${dc.bg} ${(100 * ramp(k, 0.2, 0.9)).toFixed(0)}%, var(--t-bg))`;
        }, inOut);
        if (framed) { fly.style.clipPath = "none"; fly.style.opacity = 1; }
      } finally { stop(); }
      return { cover: framed && !skipped ? "" : dc.bg };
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
    /* the sheet from the developer page, signature and all: the pen glides straight down the margin, the paper
       tears along it, the sheet is carried off to the upper right and the stub peels away to the left */
    /* the paper, for real (js/realism.js): the torn sheet is a cloth of particles held together by stretch,
       shear and bend constraints, drawn in 3D. While the pen is still tearing down the margin, an unseen hand
       pinches the top-left corner and lifts it; once the tear is through, it pulls the corner over toward the
       middle right, the sheet folds over (its back shows, the ink faintly through it) and follows, sliding and
       lifting off the page, shadow and all. The stub peels away to the left. */
    async sign(cover, st) {
      const W = innerWidth, H = innerHeight, M = salesMargin(W);
      const R = st && st.ink && st.hand && st.W === W && st.H === H ? await real() : null;
      if (!R || !R.Paper.supported()) return IN.signFlat(cover, st);
      if (st.skip) { uncover(); return; }
      const tear = tearPoints(W, H, M), pts = tear.pts;
      let img; try { img = await loadImg(st.ink); } catch { return IN.signFlat(cover, st); }
      const x0 = Math.floor(Math.min(...pts.map((q) => q[0])) - 4), rect = { x: x0, y: 0, w: W - x0, h: H };
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const sheetCanvas = () => { const c = document.createElement("canvas"); c.width = Math.round(rect.w * dpr); c.height = Math.round(H * dpr); const g = c.getContext("2d"); g.scale(dpr, dpr); g.translate(-x0, 0); return [c, g]; };
      /* the sheet's picture: its colour and ink, cut along the tear */
      const [tex, tg] = sheetCanvas();
      tg.beginPath(); [...pts].reverse().forEach(([x, y], i) => (i ? tg.lineTo(x, y) : tg.moveTo(x, y))); tg.lineTo(W + 40, -20); tg.lineTo(W + 40, H + 20); tg.closePath(); tg.clip();
      tg.fillStyle = cover; tg.fillRect(x0, 0, rect.w, H); tg.drawImage(img, 0, 0, W, H);
      /* the torn edge: pale fibres along it, with a few loose hairs */
      const [fib, fg] = sheetCanvas();
      let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      fg.strokeStyle = "#fff"; fg.lineCap = "round"; fg.lineWidth = 1.7; fg.beginPath(); pts.forEach(([x, y], i) => (i ? fg.lineTo(x + 1.3, y) : fg.moveTo(x + 1.3, y))); fg.stroke();
      fg.lineWidth = 0.7; fg.globalAlpha = 0.8;
      for (let i = 1; i < pts.length; i++) for (let j = 0; j < 3; j++) { const t = rnd(), x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t; fg.beginPath(); fg.moveTo(x + 1, y); fg.lineTo(x - 1.5 - rnd() * 3.5, y + (rnd() - 0.5) * 5); fg.stroke(); }
      let paper; try { paper = new R.Paper({ rect, tex, fib, back: paperBack(cover), front: cover }); } catch { return IN.signFlat(cover, st); }
      paper.draw({ tearV: 0 });
      /* the stub, the margin line and the pen */
      const stub = layer("sw-tear"); const stubPiece = document.createElement("div"); stubPiece.className = "sw-tear-piece";
      Object.assign(stubPiece.style, { background: `url("${st.ink}") 0 0 / ${W}px ${H}px no-repeat, ${cover}`, clipPath: tear.stubClip }); stub.appendChild(stubPiece);
      const lineL = layer("sw-fx"); const lcv = document.createElement("canvas"); lcv.className = "sw-ink"; lineL.appendChild(lcv);
      const ink = new R.Ink(lcv, { color: inkColor(), width: 2.6, nib: 40, skip: () => skipped });
      const pen = makePen(), hand = new R.Hand(pen, { lean: 30 }); hand.restore(st.hand); pen.style.opacity = 1;
      await frame();
      uncover();
      const stop = skippable();
      const cx = x0 + 16, cy = 12, pinchR = Math.max(20, Math.min(W, H) * 0.05);
      /* the corner's path: lifted while the tear runs, pulled over to the middle right, then away */
      const keys = [[0, cx, cy, 0], [0.55, cx + W * 0.05, cy + H * 0.04, H * 0.15], [1.45, W * 0.72, H * 0.48, H * 0.3], [2.2, W * 1.55, H * 0.34, H * 0.52], [2.6, W * 2.3, H * 0.2, H * 0.6]];
      const at = (t) => {
        let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
        const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(keys.length - 1, i + 2)];
        const u = Math.max(0, Math.min(1, (t - b[0]) / (c[0] - b[0]))), u2 = u * u, u3 = u2 * u;
        return [1, 2, 3].map((j) => { const m0 = ((c[j] - a[j]) / 2), m1 = ((d[j] - b[j]) / 2); return (2 * u3 - 3 * u2 + 1) * b[j] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * c[j] + (u3 - u2) * m1; });
      };
      let tearDone = false, tPull = null, tEnd = null;
      const line = [];
      for (let y = H * 0.05; y <= H + 40; y += 2) line.push([M, y]);
      const tearing = ink.stroke(line, hand, { vmax: H * 1.45, pressure: 0.92, blob: false }).then(() => {
        tearDone = true;
        hand.hop(W * 0.5, H + 320, 620, 1, () => skipped).then(() => { pen.style.opacity = 0; });
      });
      let stubT = null;
      try {
        await new Promise((done) => {
          let last = performance.now(), frames = 0, slow = 0, bail = null;
          const loop = (now) => {
            const gap = now - last, dt = Math.min(1 / 30, gap / 1000); last = now;
            if (skipped) return done();
            /* a safety net for slow machines: if the sheet can't keep 20 fps, it fades away instead of stuttering */
            if (tPull !== null && bail === null && frames++ > 2) { slow = slow * 0.8 + (gap > 50 ? 0.2 : 0); if (frames > 12 && slow > 0.6) bail = now; }
            const ty = hand.y, frac = Math.max(0, Math.min(1, (ty - H * 0.05) / (H * 0.95)));
            /* the pinch starts a third of the way down the tear */
            if (tPull === null && frac > 0.33) { tPull = now; paper.pinch(cx, cy, pinchR); }
            paper.pins = tearDone ? null : (k, x, y) => x < x0 + rect.w * 0.035 && y > ty + 8;
            if (tPull !== null) { const [gx, gy, gz] = at((now - tPull) / 1000); paper.pull(gx, gy, gz); }
            paper.step(dt);
            const fade = bail === null ? 1 : Math.max(0, 1 - (now - bail) / 350);
            paper.draw({ tearV: tearDone ? 1 : frac, fade });
            if (bail !== null && fade === 0 && tearDone && (stubT === null || now - stubT > 820)) return done();
            /* the stub goes once the sheet is well on its way */
            if (tearDone && stubT === null) stubT = now + 280;
            if (stubT !== null && now > stubT) {
              const k = Math.min(1, (now - stubT) / 820), e = k * k * (3 - 2 * k);
              stub.style.transformOrigin = `0 ${H}px`; stub.style.transform = stubPeel(e, M, H);
              stub.style.filter = `drop-shadow(${6 + 14 * e}px ${10 * e}px ${8 + 14 * e}px rgba(0,0,0,${0.3 * (1 - e)}))`;
              lineL.style.opacity = String(1 - e);
            }
            const gone = tPull !== null && (now - tPull) / 1000 > 1.6 && paper.onScreen() < 0.005;
            if (gone && tEnd === null) tEnd = now;
            if ((tEnd !== null && stubT !== null && now - stubT > 820) || (tPull !== null && now - tPull > 4200)) return done();
            requestAnimationFrame(loop);
          };
          requestAnimationFrame(loop);
        });
        await tearing;
      } finally { stop(); ink.destroy(); paper.destroy(); [stub, lineL, pen].forEach((e) => e.remove()); }
    },

    /* without WebGL (or after a resize): the sheet is carried off in 2D */
    async signFlat(cover, st) {
      const W = innerWidth, H = innerHeight, M = salesMargin(W);
      const tear = tearPoints(W, H, M);
      const wrap = layer("sw-tear");
      const sheet = document.createElement("div"); sheet.className = "sw-tear-piece"; sheet.style.background = cover; sheet.style.clipPath = tear.sheetClip; wrap.appendChild(sheet);
      const stub = layer("sw-tear"); const stubPiece = document.createElement("div"); stubPiece.className = "sw-tear-piece"; stubPiece.style.background = cover; stubPiece.style.clipPath = tear.stubClip; stub.appendChild(stubPiece);
      const ink = attrs(document.createElementNS(NS, "svg"), { viewBox: `0 0 ${W} ${H}`, class: "sw-ink" }); sheet.appendChild(ink);
      const stubInk = attrs(document.createElementNS(NS, "svg"), { viewBox: `0 0 ${W} ${H}`, class: "sw-ink" }); stubPiece.appendChild(stubInk);
      /* the same ink as on the developer page (its picture; or, if the window changed size, redrawn) */
      const same = st && st.W === W && st.H === H;
      if (same && st.ink) {
        [sheet, stubPiece].forEach((el) => { el.style.background = `url("${st.ink}") 0 0 / ${W}px ${H}px no-repeat, ${cover}`; });
      } else {
        drawSignature(ink, W, H, true);
        const paths = [...ink.querySelectorAll(".sw-sig path")], last = paths[paths.length - 1];
        const [ex, ey] = screenPt(last, last.getTotalLength());
        drawSwoop(ink, ex, ey, W, H, M, true); drawSwoop(stubInk, ex, ey, W, H, M, true);
      }
      const fib = drawFibres(ink, tear, false);
      const fxL = layer("sw-fx"); const fx = attrs(document.createElementNS(NS, "svg"), { viewBox: `0 0 ${W} ${H}`, class: "sw-ink" }); fxL.appendChild(fx);
      const line = hidePath(fx.appendChild(inkPath(`M${M} ${H * 0.05} L${M} ${H + 30}`, "2.2")), false);
      const pen = makePen();
      const p0 = same && st.pen ? st.pen : [M, H * 0.05, 18];
      pen.tilt = p0[2]; pen.at(p0[0], p0[1]); pen.style.opacity = 1;
      uncover();
      if (st && st.skip) { [wrap, stub, fxL, pen].forEach((e) => e.remove()); return; }
      const stop = skippable();
      try {
        wrap.style.transformOrigin = `${W}px ${H}px`; stub.style.transformOrigin = `0 ${H}px`;
        wrap.style.filter = "drop-shadow(-6px 0 10px rgba(0,0,0,.35))";
        const Ll = line.getTotalLength(), Lf = fib.getTotalLength();
        /* straight down the margin: the ink line is straight, the paper tears raggedly around it */
        await tween(950, (k) => {
          line.style.strokeDashoffset = Ll * (1 - k); const q = line.getPointAtLength(Ll * k);
          pen.tilt = p0[2] + (18 - p0[2]) * Math.min(1, k * 4) + 3 * Math.sin(k * 9); pen.at(q.x, q.y);
          fib.style.strokeDashoffset = Lf * (1 - Math.min(1, (q.y + 10) / (H + 20)));
          wrap.style.transform = `translateX(${(5 * k).toFixed(2)}px) rotate(${(2.2 * k * k).toFixed(3)}deg)`;
        }, (k) => (k < 0.2 ? 2.5 * k * k : 0.1 + 0.9 * ((k - 0.2) / 0.8) ** 1.15));
        pen.travel(pen.x + W * 0.35, pen.y - H * 0.6, 520, 1.2).then(() => { pen.style.opacity = 0; });
        /* the sheet is carried off; just after, the stub peels away the same way, and the ink line
           fades into the sales page's own margin line */
        await Promise.all([
          tween(1050, (k) => {
            wrap.style.transform = `translate(${(5 + W * 1.15 * k * k).toFixed(1)}px, ${(-H * 0.28 * k).toFixed(1)}px) rotate(${(2.2 + 20 * k * k).toFixed(2)}deg)`;
            wrap.style.filter = `drop-shadow(${-6 - 30 * k}px ${20 * k}px ${10 + 30 * k}px rgba(0,0,0,${0.35 + 0.2 * k}))`;
          }, (k) => k * k * (3 - 2 * k)),
          wait(560).then(() => tween(820, (k) => {
            stub.style.transform = stubPeel(k, M, H);
            stub.style.filter = `drop-shadow(${6 + 14 * k}px ${10 * k}px ${8 + 14 * k}px rgba(0,0,0,${0.3 * (1 - k)}))`;
            fxL.style.opacity = String(1 - k);
          }, (k) => k * k * (3 - 2 * k))),
        ]);
      } finally { stop(); [wrap, stub, fxL, pen].forEach((e) => e.remove()); }
    },


    /* the developer site was already shown full size on the console's screen: nothing left to play
       (after a skip, or when the server would not frame the site, it fades in from its colour) */
    async boot(cover) {
      if (!cover) { uncover(); return; }
      const sheet = layer("sw-sheet", { background: cover });
      uncover();
      await sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-out", fill: "forwards" }).finished;
      sheet.remove();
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

  function uncover() { html.classList.remove("sw-in"); html.style.removeProperty("--sw-cover"); html.style.removeProperty("--sw-cover-img"); }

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
    try { sessionStorage.setItem(KEY, JSON.stringify({ ...res, style, t: Date.now() })); } catch {}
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
    try { await IN[s.style](s.cover, s); } catch { uncover(); }
  }
  /* every page reads (and clears) the hand-off note, even when there is nothing to play */
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", () => requestAnimationFrame(land));
  else requestAnimationFrame(land);


  /* coming back with the browser's back button: clear anything left over from leaving */
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    busy = false;
    document.querySelectorAll(".sw-layer").forEach((el) => el.remove());
    if (window.miniAli) try { window.miniAli.lane(null); } catch {}
    uncover();
  });

  /* the developer page signs on the way out: fetch the ink and paper code while nothing else is happening */
  if (here === "dev" && !reduce) (window.requestIdleCallback || ((f) => setTimeout(f, 1500)))(() => real(), { timeout: 4000 });

  window.siteSwitch = { go, styles: STYLES.slice() };
})();
