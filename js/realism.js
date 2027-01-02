/* realism.js — the physical side of the signature switch (js/switch.js loads it when it needs it).

   Ink    a fountain-pen writer on a canvas. Strokes are sampled from the signature's paths and written at a
          human pace: slower through tight curves, easing in and out at each end. The line width follows an
          angled nib (thick across it, thin along it), thins with speed, pools a little where the pen lands,
          and stays glossy for a moment while it's wet.
   Hand   the pen's motion. The nib is where the ink is; the top of the pen follows the hand, which lags the
          nib on a damped spring, so the barrel swings and pivots the way it does in a real hand. It lifts
          between strokes (its shadow separating), and foreshortens slightly as it leans.
   Paper  the torn sheet as a cloth simulation (Verlet particles, stretch, shear and bend constraints, gravity,
          friction on the page beneath), drawn with WebGL in perspective and lit from the top left, with a
          paler back and a soft shadow. One corner is pinched and pulled: it folds over, and the rest follows.

   Plain browser JavaScript, no build step, no libraries. */
(() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (t) => t * t * (3 - 2 * t);
  const rgb = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim()); const h = m ? m[1] : "0a1124"; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255); };

  /* points along an SVG path (its own units), placed on screen by offset (ox, oy) and scale s, every ~step px */
  function sample(d, ox = 0, oy = 0, s = 1, step = 1.1) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("style", "position:absolute;width:0;height:0;overflow:hidden;visibility:hidden");
    const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); svg.appendChild(p); document.body.appendChild(svg);
    const L = p.getTotalLength(), n = Math.max(2, Math.ceil((L * s) / step)), pts = [];
    for (let i = 0; i <= n; i++) { const q = p.getPointAtLength((L * i) / n); pts.push([ox + q.x * s, oy + q.y * s]); }
    svg.remove();
    return pts;
  }

  /* a human timing profile: seconds at each point of a stroke */
  function timing(pts, vmax) {
    const n = pts.length, v = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 2)], b = pts[i], c = pts[Math.min(n - 1, i + 2)];
      const a1 = Math.atan2(b[1] - a[1], b[0] - a[0]), a2 = Math.atan2(c[1] - b[1], c[0] - b[0]);
      let da = Math.abs(a2 - a1); if (da > Math.PI) da = 2 * Math.PI - da;
      const ds = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, k = da / ds;             // curvature, rad/px
      const ends = Math.min(1, (i + 1) / Math.max(4, n * 0.08), (n - i) / Math.max(5, n * 0.1));
      v[i] = vmax * (0.28 + 0.72 / (1 + k * 22)) * (0.35 + 0.65 * smooth(ends));
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 1; i < n - 1; i++) v[i] = (v[i - 1] + v[i] * 2 + v[i + 1]) / 4;
    const t = new Float32Array(n);
    for (let i = 1; i < n; i++) t[i] = t[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) / Math.max(20, v[i]);
    return { t, v };
  }

  /* ---------------- Ink ---------------- */
  class Ink {
    constructor(canvas, { color = "#d4b06a", width = 2.6, nib = 40, skip = () => false } = {}) {
      this.cv = canvas; this.g = canvas.getContext("2d");
      this.color = color; this.width = width; this.nib = (nib * Math.PI) / 180; this.skip = skip;
      this.dpr = Math.min(devicePixelRatio || 1, 2);
      this.size();
      this.wet = []; /* recent segments, for the gloss of wet ink */
      this.gloss = document.createElement("canvas"); this.gloss.className = canvas.className; this.gloss.style.cssText = canvas.style.cssText;
      canvas.after(this.gloss); this.gg = this.gloss.getContext("2d");
      this.gloss.width = this.cv.width; this.gloss.height = this.cv.height; this.gg.scale(this.dpr, this.dpr);
      this._sheen = this._sheen.bind(this); this.alive = true; requestAnimationFrame(this._sheen);
    }
    size() {
      this.W = innerWidth; this.H = innerHeight;
      this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
      this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.g.lineCap = "round"; this.g.lineJoin = "round";
    }
    _seg(x0, y0, x1, y1, w, now) {
      const g = this.g;
      g.strokeStyle = this.color; g.lineWidth = w;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      this.wet.push([x0, y0, x1, y1, w, now]);
    }
    blob(x, y, r, now) { const g = this.g; g.fillStyle = this.color; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); this.wet.push([x, y, x + 0.01, y, r * 2, now]); }
    _sheen(now) {
      if (!this.alive) return;
      const gg = this.gg; gg.clearRect(0, 0, this.W, this.H);
      const life = 650;
      this.wet = this.wet.filter((s) => now - s[5] < life);
      gg.lineCap = "round";
      for (const [x0, y0, x1, y1, w, t] of this.wet) {
        const a = 0.42 * (1 - (now - t) / life) * (this.out ? Math.max(0, 1 - (now - this.out[0]) / this.out[1]) : 1);
        gg.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`; gg.lineWidth = Math.max(0.4, w * 0.32);
        gg.beginPath(); gg.moveTo(x0 - w * 0.16, y0 - w * 0.18); gg.lineTo(x1 - w * 0.16, y1 - w * 0.18); gg.stroke();
      }
      requestAnimationFrame(this._sheen);
    }
    /* width for a segment heading `dir` at speed v (of vmax) */
    w(dir, vr, pressure = 1) { return this.width * pressure * (0.5 + 0.5 * Math.abs(Math.sin(dir - this.nib))) * (1.18 - 0.38 * vr); }
    /* write one stroke of points; hand.tip follows the nib. Resolves when done. */
    stroke(pts, hand, opts = {}) {
      const { vmax = 900, pressure = 1, blob = true } = opts;
      return new Promise((done) => {
        const { t, v } = timing(pts, vmax), T = t[t.length - 1];
        let i = 1, t0 = null, lastNow = performance.now();
        const step = (now) => {
          if (t0 === null) { t0 = now; if (blob) this.blob(pts[0][0], pts[0][1], this.width * 0.5 * pressure, now); }
          const el = this.skip() ? T + 1 : (now - t0) / 1000;
          while (i < pts.length && t[i] <= el) {
            const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
            this._seg(x0, y0, x1, y1, this.w(Math.atan2(y1 - y0, x1 - x0), v[i] / vmax, pressure), now);
            i++;
          }
          /* the nib sits between the last drawn point and the next */
          const j = Math.min(i, pts.length - 1), k = j > 0 && t[j] > t[j - 1] ? clamp((el - t[j - 1]) / (t[j] - t[j - 1]), 0, 1) : 1;
          const a = pts[j - 1] || pts[0], b = pts[j];
          if (hand) { hand.tip(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, 0); hand.update((now - lastNow) / 1000); }
          lastNow = now;
          if (opts.progress) opts.progress(Math.min(1, el / (T || 1)));
          if (i >= pts.length) { done(); return; }
          requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }
    /* write several strokes, lifting the pen and carrying it to each next start */
    async strokes(list, hand, opts) {
      for (const pts of list) {
        if (hand && !this.skip()) {
          const d = Math.hypot(pts[0][0] - hand.x, pts[0][1] - hand.y);
          if (d > 1.5) await hand.hop(pts[0][0], pts[0][1], 45 + d * 0.9, Math.min(1, 0.3 + d / 180), this.skip);
        }
        await this.stroke(pts, hand, opts);
      }
    }
    dry() { this.wet = []; this.gg.clearRect(0, 0, this.W, this.H); }
    /* the last of the wet shine fades quickly (so the page can be photographed dry) */
    settle(ms = 160) { this.out = [performance.now(), ms]; return new Promise((r) => setTimeout(() => { this.dry(); r(); }, ms)); }
    destroy() { this.alive = false; this.gloss.remove(); }
  }

  /* ---------------- Hand ---------------- */
  class Hand {
    /* el: the pen element (its svg has the nib at the element's origin, pointing down) */
    constructor(el, { lean = 30, length = 232 } = {}) {
      this.el = el; this.lean = (lean * Math.PI) / 180; this.len = length;
      this.x = 0; this.y = 0; this.lift = 1; this.liftTo = 1;
      this.ax = 0; this.ay = 0; this.avx = 0; this.avy = 0; this.angle = lean; this.fore = 0.96; this.t = 0;
      this.px = 0; this.py = 0; this.vx = 0; this.vy = 0;
    }
    rest(x, y, lift = 1) {
      this.x = x; this.y = y; this.lift = this.liftTo = lift;
      this.ax = x + Math.sin(this.lean) * this.len; this.ay = y - Math.cos(this.lean) * this.len; this.avx = this.avy = 0;
      this.px = x; this.py = y; this.vx = this.vy = 0;
      this.render();
    }
    tip(x, y, lift) { this.x = x; this.y = y; if (lift !== undefined) this.liftTo = lift; }
    update(dt) {
      dt = clamp(dt || 0.016, 0.001, 0.05); this.t += dt;
      /* the hand (top of the pen) wants to sit up and to the right of the nib. It follows on a damped spring
         that matches the nib's slow drift along the line (the arm moving across) but not the quick loops of
         each letter (the fingers), so the barrel pivots and swings through every letter and stays put overall */
      const rvx = (this.x - this.px) / dt, rvy = (this.y - this.py) / dt; this.px = this.x; this.py = this.y;
      const lp = 1 - Math.exp(-dt / 0.22); this.vx += (rvx - this.vx) * lp; this.vy += (rvy - this.vy) * lp;
      const tx = this.x + Math.sin(this.lean) * this.len, ty = this.y - Math.cos(this.lean) * this.len;
      const w = 8.5, z = 0.78;                                   // natural frequency, damping ratio
      this.avx += (w * w * (tx - this.ax) + 2 * z * w * (this.vx - this.avx)) * dt; this.avy += (w * w * (ty - this.ay) + 2 * z * w * (this.vy - this.avy)) * dt;
      this.ax += this.avx * dt; this.ay += this.avy * dt;
      const lw = 20; this.lift += (this.liftTo - this.lift) * (1 - Math.exp(-lw * dt));
      this.render();
    }
    render() {
      let dx = this.ax - this.x, dy = this.y - this.ay;
      let ang = Math.atan2(dx, dy);                                       // from vertical, leaning right is positive
      ang = clamp(ang, (8 * Math.PI) / 180, (50 * Math.PI) / 180);
      const reach = Math.hypot(dx, dy) / this.len;                         // < 1 when the barrel tips toward you
      const fore = clamp(0.86 + 0.14 * reach, 0.84, 1.02), l = this.lift;
      const tremor = l < 0.2 ? Math.sin(this.t * 31) * 0.18 : 0;
      const s = 1 + 0.035 * l;
      this.el.style.transform = `translate(${(this.x + tremor).toFixed(2)}px, ${(this.y - l * 11).toFixed(2)}px) rotate(${((ang * 180) / Math.PI).toFixed(2)}deg) scale(${s.toFixed(3)}, ${(fore * s).toFixed(3)})`;
      this.el.style.setProperty("--sx", (3 + l * 16).toFixed(1) + "px"); this.el.style.setProperty("--sy", (5 + l * 24).toFixed(1) + "px");
      this.el.style.setProperty("--sb", (3 + l * 7).toFixed(1) + "px");
      this.angle = (ang * 180) / Math.PI; this.fore = fore;
      this._pose = { x: this.x + tremor, y: this.y - l * 11, ang: this.angle, sx: s, sy: fore * s, shx: 3 + l * 16, shy: 5 + l * 24, shb: 3 + l * 7 };
    }
    pose() { return this._pose; }
    /* carry the nib to (x, y) through the air, in ms, arching up by `height` (0..1) */
    hop(x, y, ms, height = 1, skip = () => false) {
      return new Promise((done) => {
        const x0 = this.x, y0 = this.y; let t0 = null, last = performance.now();
        const step = (now) => {
          if (t0 === null) t0 = now;
          const k = skip() ? 1 : clamp((now - t0) / ms, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          this.tip(x0 + (x - x0) * e, y0 + (y - y0) * e, height * Math.sin(Math.PI * k));
          this.update((now - last) / 1000); last = now;
          if (k >= 1) { this.liftTo = 0; this.lift = Math.min(this.lift, 0.15); done(); } else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }
    /* a snapshot of the pen, to carry across a page change */
    state() { return { x: this.x, y: this.y, ax: this.ax, ay: this.ay, lift: this.lift }; }
    restore(s) { this.x = this.px = s.x; this.y = this.py = s.y; this.ax = s.ax; this.ay = s.ay; this.lift = this.liftTo = s.lift; this.avx = this.avy = this.vx = this.vy = 0; this.render(); }
  }

  /* ---------------- Paper ---------------- */
  const VS = `attribute vec3 p; attribute vec2 uv; attribute vec3 n;
uniform vec2 res; uniform float D;
varying vec2 vUv; varying vec3 vN;
void main() {
  float s = D / (D - p.z); vec2 c = res * 0.5; vec2 sp = c + (p.xy - c) * s;
  vUv = uv; vN = n;
  gl_Position = vec4(sp.x / res.x * 2.0 - 1.0, 1.0 - sp.y / res.y * 2.0, -p.z / (D * 2.0), 1.0);
}`;
  const FS = `precision mediump float;
uniform sampler2D tex; uniform sampler2D fib; uniform vec3 back; uniform vec3 front; uniform vec3 L; uniform float tearV; uniform float fade;
varying vec2 vUv; varying vec3 vN;
void main() {
  vec4 c = texture2D(tex, vUv);
  if (c.a < 0.02) discard;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  /* lit relative to lying flat, so the sheet at rest is exactly its picture */
  float d = dot(N, L), lit = clamp(1.0 + 0.62 * (d - L.z), 0.42, 1.28);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float sp = max(pow(max(dot(N, H), 0.0), 38.0) - pow(H.z, 38.0), 0.0) * 0.16;
  /* the back is plain paper, with the ink showing faintly through (mirrored, as it would be) */
  float inkm = clamp(length(c.rgb - front) * 2.5, 0.0, 1.0);
  vec3 base = gl_FrontFacing ? c.rgb : mix(back, c.rgb, inkm * 0.16);
  float f = texture2D(fib, vUv).a * step(vUv.y, tearV);
  base = mix(base, vec3(0.91, 0.88, 0.81), f * 0.8);
  float a = c.a * fade;
  gl_FragColor = vec4((base * lit + sp) * a, a);
}`;

  class Paper {
    /* rect: the sheet's area on screen {x, y, w, h}; tex, fib: canvases of that area (same size) */
    static supported() { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl", { alpha: true }) || c.getContext("experimental-webgl")); } catch { return false; } }
    constructor({ rect, tex, fib, back = "#2a3350", front = "#0a1124", host = document.body, zBase = 2147482050 }) {
      this.r = rect; this.W = innerWidth; this.H = innerHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      /* the shadow underneath: quads drawn flat on the page, offset from the light, then blurred by CSS */
      this.sh = document.createElement("canvas"); this.sh.className = "sw-layer sw-paper-shadow"; this.sh.style.zIndex = zBase;
      this.sh.width = Math.round(this.W * 0.5); this.sh.height = Math.round(this.H * 0.5);
      this.sg = this.sh.getContext("2d"); this.sg.scale(0.5, 0.5);
      this.cv = document.createElement("canvas"); this.cv.className = "sw-layer sw-paper"; this.cv.style.zIndex = zBase + 1;
      this.cv.width = Math.round(this.W * dpr); this.cv.height = Math.round(this.H * dpr);
      host.appendChild(this.sh); host.appendChild(this.cv);
      const gl = (this.gl = this.cv.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true }) || this.cv.getContext("experimental-webgl"));
      if (!gl) throw new Error("no webgl");
      const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
      const pr = (this.pr = gl.createProgram()); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      gl.useProgram(pr);
      const texOf = (canvas, unit) => {
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      texOf(tex, 0); texOf(fib, 1);
      const U = (n) => gl.getUniformLocation(pr, n);
      gl.uniform1i(U("tex"), 0); gl.uniform1i(U("fib"), 1);
      gl.uniform3fv(U("back"), rgb(back)); gl.uniform3fv(U("front"), rgb(front));
      const L = [-0.38, -0.5, 0.78], ll = Math.hypot(...L); gl.uniform3fv(U("L"), L.map((v) => v / ll));
      this.uRes = U("res"); this.uD = U("D"); this.uTear = U("tearV"); this.uFade = U("fade");
      this.D = Math.max(this.W, this.H) * 1.7;
      gl.uniform2f(this.uRes, this.W, this.H); gl.uniform1f(this.uD, this.D); gl.uniform1f(this.uTear, 0); gl.uniform1f(this.uFade, 1);
      gl.viewport(0, 0, this.cv.width, this.cv.height);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.frontFace(gl.CW);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      this._grid();
    }
    _grid() {
      const gl = this.gl, { x, y, w, h } = this.r;
      const cols = (this.cols = w >= h ? 36 : 22), rows = (this.rows = clamp(Math.round((cols * h) / w), 14, 46));
      const n = (this.n = cols * rows);
      this.P = new Float32Array(n * 3); this.O = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.UV = new Float32Array(n * 2); this.inv = new Float32Array(n).fill(1);
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i, u = i / (cols - 1), v = j / (rows - 1);
        this.P[k * 3] = this.O[k * 3] = x + u * w; this.P[k * 3 + 1] = this.O[k * 3 + 1] = y + v * h; this.P[k * 3 + 2] = this.O[k * 3 + 2] = 0;
        this.UV[k * 2] = u; this.UV[k * 2 + 1] = v;
      }
      /* constraints: stretch (neighbours), shear (diagonals) and bend (two apart), with stiffness */
      const C = [];
      const add = (a, b, s) => { const dx = this.P[a * 3] - this.P[b * 3], dy = this.P[a * 3 + 1] - this.P[b * 3 + 1]; C.push(a, b, Math.hypot(dx, dy), s); };
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        if (i + 1 < cols) add(k, k + 1, 1);
        if (j + 1 < rows) add(k, k + cols, 1);
        if (i + 1 < cols && j + 1 < rows) { add(k, k + cols + 1, 0.9); add(k + 1, k + cols, 0.9); }
        /* paper resists bending (cloth wouldn't): springs two and three particles apart keep the curl smooth */
        if (i + 2 < cols) add(k, k + 2, 0.9);
        if (j + 2 < rows) add(k, k + cols * 2, 0.9);
        if (i + 3 < cols) add(k, k + 3, 0.55);
        if (j + 3 < rows) add(k, k + cols * 3, 0.55);
        if (i + 2 < cols && j + 2 < rows) { add(k, k + cols * 2 + 2, 0.5); add(k + 2, k + cols * 2, 0.5); }
      }
      this.C = new Float32Array(C); this.R = this.P.slice(); this.pins = null; this.sub = 2; this.iters = 7;
      const idx = [];
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) { const k = j * cols + i; idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols); }
      this.idx = new Uint16Array(idx);
      this.bP = gl.createBuffer(); this.bUV = gl.createBuffer(); this.bN = gl.createBuffer(); this.bI = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bUV); gl.bufferData(gl.ARRAY_BUFFER, this.UV, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.idx, gl.STATIC_DRAW);
      const at = (name) => gl.getAttribLocation(this.pr, name);
      this.aP = at("p"); this.aUV = at("uv"); this.aN = at("n");
      this.grab = null;
    }
    /* pinch particles near (x, y) (a small patch, moved rigidly by pull()) */
    pinch(x, y, radius = 26) {
      const g = [];
      for (let k = 0; k < this.n; k++) { const dx = this.P[k * 3] - x, dy = this.P[k * 3 + 1] - y; if (dx * dx + dy * dy <= radius * radius) g.push([k, dx, dy]); }
      if (!g.length) { let best = 0, bd = 1e9; for (let k = 0; k < this.n; k++) { const d = (this.P[k * 3] - x) ** 2 + (this.P[k * 3 + 1] - y) ** 2; if (d < bd) { bd = d; best = k; } } g.push([best, 0, 0]); }
      this.grab = g; this.gx = x; this.gy = y; this.gz = 0;
    }
    pull(x, y, z) { this.gx = x; this.gy = y; this.gz = z; }
    step(dt) {
      const t0 = performance.now();
      const P = this.P, O = this.O, R = this.R, n = this.n, C = this.C, g = 1700, damp = 0.985, sub = this.sub, h = dt / sub;
      /* which particles are still joined to the stub (below the tear): decided once per frame */
      const pinned = [];
      if (this.pins) for (let k = 0; k < n; k++) if (this.pins(k, R[k * 3], R[k * 3 + 1])) pinned.push(k * 3);
      const hold = () => {
        if (this.grab) for (const [k, dx, dy] of this.grab) { const i = k * 3; P[i] = this.gx + dx; P[i + 1] = this.gy + dy; P[i + 2] = this.gz; }
        for (const i of pinned) { P[i] = O[i] = R[i]; P[i + 1] = O[i + 1] = R[i + 1]; P[i + 2] = O[i + 2] = 0; }
      };
      for (let s = 0; s < sub; s++) {
        for (let k = 0; k < n; k++) {
          const i = k * 3, x = P[i], y = P[i + 1], z = P[i + 2];
          let vx = (x - O[i]) * damp, vy = (y - O[i + 1]) * damp, vz = (z - O[i + 2]) * damp;
          if (z <= 0.01) { vx *= 0.72; vy *= 0.72; }                           // friction on the page beneath
          O[i] = x; O[i + 1] = y; O[i + 2] = z;
          P[i] = x + vx; P[i + 1] = y + vy; P[i + 2] = z + vz - g * h * h;
        }
        hold();
        for (let it = 0; it < this.iters; it++) {
          for (let c = 0; c < C.length; c += 4) {
            const a = C[c] * 3, b = C[c + 1] * 3, rest = C[c + 2], st = C[c + 3];
            const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2];
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = ((d - rest) / d) * 0.5 * st;
            P[a] += dx * diff; P[a + 1] += dy * diff; P[a + 2] += dz * diff;
            P[b] -= dx * diff; P[b + 1] -= dy * diff; P[b + 2] -= dz * diff;
          }
          for (let k = 2; k < n * 3; k += 3) if (P[k] < 0) P[k] = 0;               // it can't go through the page
          hold();
        }
      }
      /* a frame budget: on a slow machine, fewer solver passes (the paper gets a touch softer, the motion stays smooth) */
      const ms = performance.now() - t0; this.calls = (this.calls || 0) + 1;
      if (this.calls <= 8) return;                                   // the first frames include the JIT warming up
      this.cost = this.cost === undefined ? ms : this.cost * 0.7 + ms * 0.3;
      if (this.sub > 1 && this.cost > 9) { this.sub = 1; this.cost *= 0.55; }                  // 14 passes → 7
      else if (this.sub === 1 && this.cost > 8 && this.iters > 6) { this.iters--; this.cost *= 0.85; }
    }
    _normals() {
      const P = this.P, N = this.N, cols = this.cols, rows = this.rows;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i, l = j * cols + Math.max(0, i - 1), r = j * cols + Math.min(cols - 1, i + 1), u = Math.max(0, j - 1) * cols + i, d = Math.min(rows - 1, j + 1) * cols + i;
        const ax = P[r * 3] - P[l * 3], ay = P[r * 3 + 1] - P[l * 3 + 1], az = P[r * 3 + 2] - P[l * 3 + 2];
        const bx = P[d * 3] - P[u * 3], by = P[d * 3 + 1] - P[u * 3 + 1], bz = P[d * 3 + 2] - P[u * 3 + 2];
        let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const m = Math.hypot(nx, ny, nz) || 1;
        N[k * 3] = nx / m; N[k * 3 + 1] = ny / m; N[k * 3 + 2] = nz / m;
      }
    }
    draw({ tearV = 1, fade = 1 } = {}) {
      const gl = this.gl;
      this._normals();
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(this.uTear, tearV); gl.uniform1f(this.uFade, fade);
      const bind = (buf, data, loc, size, dyn) => { gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (data) gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0); };
      bind(this.bP, this.P, this.aP, 3, true); bind(this.bUV, null, this.aUV, 2); bind(this.bN, this.N, this.aN, 3, true);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI);
      gl.drawElements(gl.TRIANGLES, this.idx.length, gl.UNSIGNED_SHORT, 0);
      /* shadow: the lifted parts, dropped onto the page away from the light. Each band of height is filled
         as one shape (so overlapping cells don't darken each other), and the bands stack into a soft falloff */
      const sg = this.sg, P = this.P, cols = this.cols, rows = this.rows;
      sg.clearRect(0, 0, this.W, this.H);
      sg.fillStyle = "#000";
      for (const [zmin, a] of [[1.5, 0.12], [30, 0.1], [90, 0.08]]) {
        sg.globalAlpha = a * fade; sg.beginPath(); let any = false;
        for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
          const ks = [j * cols + i, j * cols + i + 1, (j + 1) * cols + i + 1, (j + 1) * cols + i];
          if ((P[ks[0] * 3 + 2] + P[ks[1] * 3 + 2] + P[ks[2] * 3 + 2] + P[ks[3] * 3 + 2]) / 4 < zmin) continue;
          any = true;
          const q4 = ks.map((k) => { const z = P[k * 3 + 2]; return [P[k * 3] + z * 0.42, P[k * 3 + 1] + z * 0.55]; });
          let area = 0; for (let q = 0; q < 4; q++) { const [x1, y1] = q4[q], [x2, y2] = q4[(q + 1) & 3]; area += x1 * y2 - x2 * y1; }
          if (area < 0) q4.reverse();                                  // one winding, so folded cells add up instead of cancelling
          q4.forEach(([sx, sy], q) => (q ? sg.lineTo(sx, sy) : sg.moveTo(sx, sy)));
          sg.closePath();
        }
        if (any) sg.fill("nonzero");
      }
      sg.globalAlpha = 1;
    }
    /* how much of the sheet is still on screen (0..1, by particles) */
    onScreen() {
      let c = 0; const P = this.P, D = this.D, cx = this.W / 2, cy = this.H / 2;
      for (let k = 0; k < this.n; k++) { const s = D / (D - P[k * 3 + 2]), x = cx + (P[k * 3] - cx) * s, y = cy + (P[k * 3 + 1] - cy) * s; if (x > -40 && x < this.W + 40 && y > -40 && y < this.H + 40) c++; }
      return c / this.n;
    }
    destroy() { this.cv.remove(); this.sh.remove(); const ext = this.gl && this.gl.getExtension("WEBGL_lose_context"); if (ext) ext.loseContext(); }
  }

  window.swReal = { Ink, Hand, Paper, sample, timing };
})();
