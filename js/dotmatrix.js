/* dotmatrix.js — a 5×7 dot-matrix display drawn on a canvas, like the amber VFD on a cash register.
   Used by the sales unit (/sales/) and the sales door on /welcome/. Every glyph is drawn here, so
   every character looks as intended (no font quirks).

   const d = DotMatrix(canvas, { cells: 10 });  d.show("121% TGT");  d.marquee("HI SHOPIFY TEAM", done);
   Colours come from the canvas's CSS: --dm-lit (lit dots) and --dm-off (unlit dots). */
(() => {
  "use strict";
  const G = {
    "0": "01110 10001 10011 10101 11001 10001 01110", "1": "00100 01100 00100 00100 00100 00100 01110",
    "2": "01110 10001 00001 00010 00100 01000 11111", "3": "11111 00010 00100 00010 00001 10001 01110",
    "4": "00010 00110 01010 10010 11111 00010 00010", "5": "11111 10000 11110 00001 00001 10001 01110",
    "6": "00110 01000 10000 11110 10001 10001 01110", "7": "11111 00001 00010 00100 01000 01000 01000",
    "8": "01110 10001 10001 01110 10001 10001 01110", "9": "01110 10001 10001 01111 00001 00010 01100",
    A: "01110 10001 10001 10001 11111 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110",
    C: "01110 10001 10000 10000 10000 10001 01110", D: "11100 10010 10001 10001 10001 10010 11100",
    E: "11111 10000 10000 11110 10000 10000 11111", F: "11111 10000 10000 11110 10000 10000 10000",
    G: "01110 10001 10000 10111 10001 10001 01111", H: "10001 10001 10001 11111 10001 10001 10001",
    I: "01110 00100 00100 00100 00100 00100 01110", J: "00111 00010 00010 00010 00010 10010 01100",
    K: "10001 10010 10100 11000 10100 10010 10001", L: "10000 10000 10000 10000 10000 10000 11111",
    M: "10001 11011 10101 10101 10001 10001 10001", N: "10001 10001 11001 10101 10011 10001 10001",
    O: "01110 10001 10001 10001 10001 10001 01110", P: "11110 10001 10001 11110 10000 10000 10000",
    Q: "01110 10001 10001 10001 10101 10010 01101", R: "11110 10001 10001 11110 10100 10010 10001",
    S: "01111 10000 10000 01110 00001 00001 11110", T: "11111 00100 00100 00100 00100 00100 00100",
    U: "10001 10001 10001 10001 10001 10001 01110", V: "10001 10001 10001 10001 10001 01010 00100",
    W: "10001 10001 10001 10101 10101 10101 01010", X: "10001 10001 01010 00100 01010 10001 10001",
    Y: "10001 10001 10001 01010 00100 00100 00100", Z: "11111 00001 00010 00100 01000 10000 11111",
    "%": "11000 11001 00010 00100 01000 10011 00011", "$": "00100 01111 10100 01110 00101 11110 00100",
    "#": "01010 01010 11111 01010 11111 01010 01010", "+": "00000 00100 00100 11111 00100 00100 00000",
    "-": "00000 00000 00000 11111 00000 00000 00000", "/": "00000 00001 00010 00100 01000 10000 00000",
    ".": "00000 00000 00000 00000 00000 01100 01100", ":": "00000 01100 01100 00000 01100 01100 00000",
    ">": "01000 00100 00010 00001 00010 00100 01000", "~": "00000 00000 01000 10101 00010 00000 00000",
    "!": "00100 00100 00100 00100 00100 00000 00100", "&": "01100 10010 10100 01000 10101 10010 01101",
    "'": "01100 00100 01000 00000 00000 00000 00000", ",": "00000 00000 00000 00000 01100 00100 01000", " ": "00000 00000 00000 00000 00000 00000 00000",
  };
  const rows = {};
  for (const k in G) rows[k] = G[k].split(" ").map((r) => r.split("").map(Number));
  /* accents fold to their base letter (É → E); anything without a glyph shows as a blank cell */
  const glyph = (ch) => rows[ch] || rows[String(ch).toUpperCase()] || rows[String(ch).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase()] || rows[" "];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.DotMatrix = function (canvas, opts = {}) {
    const N = opts.cells || 10, COLS = N * 6 - 1, ROWS = 7;
    const g = canvas.getContext("2d");
    canvas.style.aspectRatio = COLS + " / " + ROWS;
    let cur = " ".repeat(N), prev = cur, t0 = 0, delays = [], raf = 0, W = 0, H = 0, p = 0;
    let lit = "#ffb03a", off = "rgba(255,176,58,.08)";
    const colors = () => { const cs = getComputedStyle(canvas); lit = cs.getPropertyValue("--dm-lit").trim() || lit; off = cs.getPropertyValue("--dm-off").trim() || off; };
    function size() {
      const w = canvas.clientWidth || canvas.parentNode.clientWidth;
      p = w / COLS; W = w; H = p * ROWS;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      colors(); draw(performance.now());
    }
    const pad = (s) => { s = String(s).toUpperCase(); return s.length >= N ? s.slice(0, N) : " ".repeat(N - s.length) + s; };
    function dot(x, y, on) {
      const s = p * 0.74, r = s * 0.28, px = x * p + (p - s) / 2, py = y * p + (p - s) / 2;
      g.fillStyle = on ? lit : off;
      g.beginPath();
      if (g.roundRect) g.roundRect(px, py, s, s, r); else g.rect(px, py, s, s);
      g.fill();
    }
    function draw(now) {
      g.clearRect(0, 0, W, H);
      const t = now - t0;
      for (let c = 0; c < N; c++) {
        /* each cell flips to its new character at its own moment, with one dim flash in between */
        const d = delays[c] || 0, ch = t >= d + 40 ? cur[c] : t >= d ? "~" : prev[c];
        const gl = glyph(ch), x0 = c * 6;
        g.shadowBlur = 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < 5; x++) if (!gl[y][x]) dot(x0 + x, y, false);
        g.shadowColor = lit; g.shadowBlur = p * 1.1;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < 5; x++) if (gl[y][x]) dot(x0 + x, y, true);
      }
      g.shadowBlur = 0;
      if (t < 260) raf = requestAnimationFrame(draw);
    }
    /* marquee: text longer than the display scrolls through it once, right to left, then calls done */
    let mq = 0;
    function marquee(text, done) {
      cancelAnimationFrame(raf); cancelAnimationFrame(mq);
      const str = " ".repeat(N) + String(text).toUpperCase() + " ".repeat(N);
      const cols = [];
      for (const ch of str) { const gl = glyph(ch); for (let x = 0; x < 6; x++) cols.push(gl.map((r) => (x < 5 ? r[x] : 0))); }
      const total = cols.length - COLS, speed = reduce ? 0 : 30; /* columns per second */
      if (!speed) { show(String(text).slice(0, N)); if (done) setTimeout(done, 2400); return; }
      const t0 = performance.now();
      (function step(now) {
        const off = Math.max(0, Math.min(total, Math.floor(((now - t0) / 1000) * speed)));
        g.clearRect(0, 0, W, H);
        g.shadowBlur = 0;
        for (let c = 0; c < COLS; c++) for (let y = 0; y < ROWS; y++) if (!cols[off + c][y]) dot(c, y, false);
        g.shadowColor = lit; g.shadowBlur = p * 1.1;
        for (let c = 0; c < COLS; c++) for (let y = 0; y < ROWS; y++) if (cols[off + c][y]) dot(c, y, true);
        g.shadowBlur = 0;
        if (off < total) mq = requestAnimationFrame(step);
        else { cur = " ".repeat(N); prev = cur; if (done) done(); }
      })(t0);
    }
    function show(text) {
      cancelAnimationFrame(mq);
      const next = pad(text);
      if (next === cur) return;
      prev = cur; cur = next;
      delays = Array.from({ length: N }, (_, i) => (reduce || cur[i] === prev[i] ? -100 : Math.random() * 180));
      t0 = performance.now(); cancelAnimationFrame(raf); draw(t0);
    }
    if ("ResizeObserver" in window) new ResizeObserver(size).observe(canvas); else addEventListener("resize", size);
    new MutationObserver(() => { colors(); t0 = 0; draw(performance.now()); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-sales-theme", "data-palette"] });
    size();
    return { show, marquee, refresh() { colors(); t0 = 0; draw(performance.now()); } };
  };
})();
