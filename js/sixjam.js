/* sixjam.js — 6ix Jam, a 2D pixel musical arena for AliOS.
   Mini Ali is drawn with the same palette and config as js/mini.js.
   Part of alinategh.com. Plain browser JavaScript, no build step. */
(() => {
  "use strict";

  const SAVE = "an.sixjam";
  const PENTA = [220.0, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];
  const NOTE_NAMES = ["A", "C", "D", "E", "G", "A", "C", "D", "E"];
  const GW = 61, GH = 46, CX = 30, FY = 42;
  const WORLD_W = 560, WORLD_H = 340;
  const TRACK_Y = 214, TRACK_H = 22;

  const HAIR = { "dark brown": "#3b2618", black: "#1d1716", brown: "#5a3a22", "light brown": "#86592f", blonde: "#c49a55", auburn: "#73311d", gray: "#8c8a90" };
  const SKIN = { light: "#f3d5bd", "light-medium": "#e4b896", medium: "#d29d74", olive: "#c39265", tan: "#a8724a", brown: "#86553a", deep: "#5e3a28" };
  const JACKET = { cream: "#ebe6da", navy: "#2a3768", black: "#2b2b33", claret: "#9c3550", forest: "#2f5d46", gray: "#6b7080" };
  const DEF = { on: "yes", hair: "dark brown", skin: "light-medium", shirt: "cream", glasses: "no", beard: "mustache & goatee" };

  const rgb = (h) => {
    h = String(h || "").trim().replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16);
    return isNaN(n) ? [200, 160, 90] : [n >> 16 & 255, n >> 8 & 255, n & 255];
  };
  const hex = (a) => "#" + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const shade = (h, k) => hex(rgb(h).map((v) => v * (1 - k)));
  const tint = (h, k) => hex(rgb(h).map((v) => v + (255 - v) * k));
  const mix = (a, b, k) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  function loadSave() {
    try {
      const v = JSON.parse(localStorage.getItem(SAVE) || "{}");
      return { best: v.best | 0, wave: v.wave | 0, mute: !!v.mute };
    } catch { return { best: 0, wave: 0, mute: false }; }
  }
  function writeSave(s) {
    try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {}
  }

  /* ---------- Mini Ali pixel sprite, same look as mini.js ---------- */
  function makeSprite() {
    let cfg = Object.assign({}, DEF, window.__miniCfg || {});
    let pal = {};
    let buf = new Array(GW * GH);
    let curl = 0, sway = 0;
    const P = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < GW && y < GH) buf[y * GW + x] = c; };
    const R = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) P(x + i, y + j, c); };
    const L = (x0, y0, x1, y1, c, t = 1) => {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), o = Math.floor((t - 1) / 2);
      for (let i = 0; i <= n; i++) R(Math.round(x0 + (x1 - x0) * i / n) - o, Math.round(y0 + (y1 - y0) * i / n) - o, t, t, c);
    };
    function buildPalette() {
      cfg = Object.assign({}, DEF, window.__miniCfg || {});
      const css = getComputedStyle(document.documentElement), tok = (n, d) => (css.getPropertyValue(n) || d).trim() || d;
      const accent = tok("--accent", "#e2b25a"), accent2 = tok("--accent-2", "#d9607f"), cool = tok("--cool", "#93b6ff");
      const hair = HAIR[cfg.hair] || HAIR["dark brown"], skin = SKIN[cfg.skin] || SKIN["light-medium"];
      const jk = JACKET[cfg.shirt] || (cfg.shirt === "theme colour" ? accent : JACKET.cream);
      pal = {
        hair, hairS: shade(hair, .4), hairHi: mix(hair, "#b8804a", .42), hairHi2: mix(hair, "#d9a868", .62),
        brow: shade(hair, .45), beard: shade(hair, .22), stub: mix(skin, hair, .5),
        skin, skinS: shade(skin, .13), skinD: shade(skin, .25), lip: mix(skin, "#a14b45", .45), mouthD: "#4a2026",
        eyeW: "#f1ece4", eye: "#23150e",
        jk, jkS: shade(jk, .15), jkD: shade(jk, .3), jkHi: tint(jk, .45), zip: mix(jk, "#6c675d", .5),
        tee: "#f8f7f3", teeS: "#dedcd5",
        denim: "#3d5f93", denimS: "#2b456f", denimHi: "#5b7eb3",
        shoe: "#efece5", sole: "#a39d91",
        gl: "#151722", accent, accent2, cool, ok: "#57d184", dust: "#e9e4d8", out: "#0b0e1c",
        wood: "#7a5534", vinyl: "#141419", vinylHi: "#6a6a7c",
      };
    }
    buildPalette();
    const CURL_TILE = [".s..", "s.s.", ".h.."];
    function hairPix(x, y, rel) {
      const yy = y + 30, band = Math.floor(yy / 3), live = rel > 5 ? curl : 0;
      const c = CURL_TILE[yy % 3][(x + 40 + (band % 2) * 2 + live) % 4];
      if (c === "s") return pal.hairS;
      if (c === "h") return rel > 7 ? pal.hairHi2 : pal.hairHi;
      return rel > 10 && (x + y) % 5 === 0 ? pal.hairHi : pal.hair;
    }
    const edge = (r, k) => r < 3 ? (r + k) % 2 : ((r + curl + k) % 3 === 0) ? 1 : 0;
    const strandOff = (r) => r >= 11 ? sway : 0;
    const HAIR_ROWS = [[-3, 1, 8], [-2, 0, 9], [-1, -1, 10], [0, -2, 11], [1, -2, 11]];
    function hairBack(hx, hy) {
      for (const [r, l, rt] of HAIR_ROWS) for (let x = hx + l - edge(r, 0); x <= hx + rt + edge(r, 1); x++) P(x, hy + r, hairPix(x, hy + r, r));
      for (let r = 2; r <= 13; r++) {
        const o = strandOff(r);
        for (let x = hx - 2 - edge(r, 0) + o; x <= hx + 11 + edge(r, 1) + o; x++) P(x, hy + r, hairPix(x, hy + r, r));
      }
    }
    function hairFront(hx, hy) {
      R(hx, hy - 1, 10, 1, pal.hair); for (let x = hx; x < hx + 10; x++) P(x, hy - 1, hairPix(x, hy - 1, -1));
      for (const x of [hx, hx + 1, hx + 2, hx + 3, hx + 6, hx + 7, hx + 8, hx + 9]) P(x, hy, hairPix(x, hy, 0));
      for (const x of [hx, hx + 1, hx + 8, hx + 9]) P(x, hy + 1, hairPix(x, hy + 1, 1));
      for (let r = 2; r <= 4; r++) { P(hx, hy + r, hairPix(hx, hy + r, r)); P(hx + 9, hy + r, hairPix(hx + 9, hy + r, r)); }
      const s = sway > 0 ? 1 : 0;
      P(hx + 3 + s, hy + 1, pal.hair); P(hx + 2 + s, hy + 2, pal.hairS); P(hx + 3 + s, hy + 4, pal.hairHi);
    }
    function hairStrands(hx, hy) {
      for (let r = 9; r <= 13; r++) {
        const o = strandOff(r), y = hy + r;
        for (let x = hx - 3 - edge(r, 0) + o; x <= hx - 1 + o; x++) P(x, y, hairPix(x, y, r));
        for (let x = hx + 10 + o; x <= hx + 12 + edge(r, 1) + o; x++) P(x, y, hairPix(x, y, r));
      }
      [[14, [-3, -1, 10, 12]], [15, [-2, 11]]].forEach(([r, xs]) => xs.forEach((dx) => P(hx + dx + sway, hy + r, ((dx + curl) & 1) ? pal.hairHi2 : pal.hairHi)));
    }
    function face(hx, hy, o) {
      const glasses = cfg.glasses === "yes", blink = !!o.blink, lk = o.look || 0;
      R(hx + 1, hy, 8, 2, pal.skin); R(hx, hy + 2, 10, 6, pal.skin); R(hx + 1, hy + 8, 8, 1, pal.skin); R(hx + 2, hy + 9, 6, 1, pal.skin); R(hx + 3, hy + 10, 4, 1, pal.skin);
      P(hx + 9, hy + 6, pal.skinS); P(hx + 8, hy + 8, pal.skinS);
      R(hx + 1, hy + 3, 3, 1, pal.brow); R(hx + 6, hy + 3, 3, 1, pal.brow);
      const ey = hy + 5;
      if (blink) { R(hx + 1, ey, 3, 1, pal.brow); R(hx + 6, ey, 3, 1, pal.brow); }
      else {
        const d = lk < 0 ? -1 : lk > 0 ? 1 : 0;
        R(hx + 1, ey, 3, 1, pal.eyeW); R(hx + 6, ey, 3, 1, pal.eyeW); P(hx + 2 + d, ey, pal.eye); P(hx + 7 + d, ey, pal.eye);
      }
      P(hx + 4, hy + 6, pal.skinS); P(hx + 4, hy + 7, pal.skinD); P(hx + 5, hy + 7, pal.skinD);
      const b = cfg.beard;
      if (b === "mustache & goatee") {
        P(hx, hy + 7, pal.stub); P(hx + 1, hy + 8, pal.stub); P(hx + 9, hy + 7, pal.stub); P(hx + 8, hy + 8, pal.stub);
        R(hx + 2, hy + 8, 6, 1, pal.beard); P(hx + 2, hy + 9, pal.beard); P(hx + 7, hy + 9, pal.beard);
        R(hx + 3, hy + 10, 4, 1, pal.beard); R(hx + 3, hy + 11, 4, 1, pal.beard);
      } else if (b === "full beard") {
        R(hx, hy + 6, 1, 3, pal.beard); R(hx + 9, hy + 6, 1, 3, pal.beard); R(hx + 1, hy + 8, 8, 2, pal.beard); R(hx + 2, hy + 10, 6, 2, pal.beard);
      } else if (b === "stubble") {
        [[0, 7], [1, 8], [9, 7], [8, 8], [3, 8], [6, 8], [3, 10], [4, 10], [5, 10], [6, 10]].forEach(([x, y]) => P(hx + x, hy + y, pal.stub));
      }
      if (o.mouth === "open") R(hx + 4, hy + 9, 2, 2, pal.mouthD); else { P(hx + 4, hy + 9, pal.lip); P(hx + 5, hy + 9, pal.lip); }
      if (glasses) {
        R(hx, hy + 4, 5, 1, pal.gl); R(hx + 5, hy + 4, 5, 1, pal.gl); R(hx, hy + 6, 5, 1, pal.gl); R(hx + 5, hy + 6, 5, 1, pal.gl);
        [0, 4, 5, 9].forEach((x) => P(hx + x, hy + 5, pal.gl));
      }
    }
    function head(hx, hy, o) { face(hx, hy, o); hairFront(hx, hy); hairStrands(hx, hy); }
    function jacketTorso(ty, rows = 10) {
      R(CX - 6, ty, 12, rows, pal.jk); R(CX + 4, ty + 1, 2, rows - 1, pal.jkS); R(CX - 6, ty + rows - 1, 12, 1, pal.jkS);
      R(CX - 2, ty, 4, rows - 1, pal.tee); R(CX + 1, ty + 1, 1, rows - 2, pal.teeS); R(CX - 1, ty, 2, 1, pal.skinS);
      for (let y = ty + 2; y < ty + rows - 1; y++) { P(CX - 3, y, (y & 1) ? pal.zip : pal.jkS); P(CX + 2, y, (y & 1) ? pal.zip : pal.jkS); }
      R(CX - 5, ty, 3, 1, pal.jkHi); R(CX - 4, ty + 1, 2, 1, pal.jkHi); P(CX - 3, ty + 2, pal.jkHi);
      R(CX + 2, ty, 3, 1, pal.jkHi); R(CX + 2, ty + 1, 2, 1, pal.jkHi); P(CX + 2, ty + 2, pal.jkHi);
      P(CX - 5, ty + 1, pal.jkD); P(CX + 4, ty + 1, pal.jkD);
    }
    function armF(dir, kind, ty) {
      const x = dir < 0 ? CX - 9 : CX + 6;
      if (kind === "down" || kind === "swing") {
        const s = kind === "swing" ? 1 : 0;
        R(x, ty + 1, 3, 8 - s, pal.jk); R(dir < 0 ? x : x + 2, ty + 1, 1, 8 - s, pal.jkS); R(x, ty + 8 - s, 3, 1, pal.jkHi);
        R(x + (dir < 0 ? 0 : 1), ty + 9 - s, 2, 2, pal.skin); return;
      }
      const sx = dir > 0 ? CX + 7 : CX - 8, hi = kind === "up1", hx = sx + dir * (hi ? 3 : 5), hy = ty - (hi ? 9 : 8);
      L(sx, ty + 2, hx + (dir > 0 ? 0 : 1), hy + 3, pal.jk, 3); R(hx, hy, 2, 3, pal.skin);
    }
    function legs(kind) {
      const a = kind === "walkA" ? 1 : 0, b = kind === "walkB" ? 1 : 0, top = FY - 8;
      R(CX - 4, top, 4, 7 - a, pal.denim); R(CX, top, 4, 7 - b, pal.denim);
      R(CX - 3, top + 1, 1, 4 - a, pal.denimHi); R(CX + 2, top + 1, 1, 4 - b, pal.denimHi);
      R(CX - 1, top + 2, 1, 5 - a, pal.denimS); R(CX, top + 2, 1, 5 - b, pal.denimS);
      R(CX - 5, FY - 1 - a, 5, 1, pal.shoe); R(CX - 5, FY - a, 5, 1, pal.sole);
      R(CX, FY - 1 - b, 5, 1, pal.shoe); R(CX, FY - b, 5, 1, pal.sole);
    }
    function guitar(ty, shred) {
      R(CX + 4, ty + 4, 14, 5, pal.wood); R(CX + 16, ty + 3, 4, 7, pal.wood);
      R(CX + 6, ty + 5, 8, 1, pal.accent); P(CX + 18, ty + 5, pal.accent2);
      if (shred) { P(CX + 10, ty + 2, pal.cool); P(CX + 13, ty + 1, pal.accent); }
    }
    function stand(o) {
      const up = o.bob || 0, hx = CX - 5 + (o.lean || 0), hy = FY - 29 + up, ty = FY - 17 + up;
      hairBack(hx, hy); legs(o.legs);
      R(CX - 2, ty - 1, 4, 1, pal.skinS);
      jacketTorso(ty);
      if (o.pose === "shred") { armF(-1, "up1", ty); armF(1, "up2", ty); guitar(ty, o.shred); }
      else if (o.pose === "sing") { armF(-1, "up2", ty); armF(1, "up1", ty); }
      else { armF(-1, o.armL || "down", ty); armF(1, o.armR || "down", ty); }
      head(hx, hy, o);
    }
    function paint(pose, t, faceDir) {
      curl = ((t / 180) | 0) % 3;
      sway = Math.sin(t / 420) > 0.2 ? 1 : Math.sin(t / 420) < -0.2 ? -1 : 0;
      buf = new Array(GW * GH);
      const bob = pose === "hit" ? 0 : (Math.sin(t / 280) > 0 ? 1 : 0);
      if (pose === "shred") stand({ pose: "shred", bob, mouth: "open", shred: ((t / 80) | 0) % 2, look: faceDir });
      else if (pose === "sing") stand({ pose: "sing", bob, mouth: "open", look: 0 });
      else if (pose === "dash") stand({ legs: ((t / 70) | 0) % 2 ? "walkA" : "walkB", armL: "swing", armR: "swing", lean: faceDir, look: faceDir, bob: 0 });
      else stand({ bob, look: faceDir, legs: ((t / 160) | 0) % 2 ? "walkA" : "walkB" });
      const out = buf.slice();
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        const i = y * GW + x; if (buf[i]) continue;
        if ((x > 0 && buf[i - 1]) || (x < GW - 1 && buf[i + 1]) || (y > 0 && buf[i - GW]) || (y < GH - 1 && buf[i + GW])) out[i] = pal.out;
      }
      return { pix: out, pal, face: faceDir };
    }
    return { paint, palette: () => pal, rebuild: buildPalette };
  }

  function blitSprite(g, spr, x, y, flash) {
    const { pix, face } = spr;
    for (let yy = 0; yy < GH; yy++) for (let xx = 0; xx < GW; xx++) {
      const c = pix[yy * GW + xx];
      if (!c) continue;
      g.fillStyle = flash ? "#fff6d8" : c;
      g.fillRect((x + (face > 0 ? xx : GW - 1 - xx)) | 0, (y + yy) | 0, 1, 1);
    }
  }

  /* ---------- chiptune audio, always in key ---------- */
  function makeAudio() {
    let ctx = null, master = null, muted = loadSave().mute, unlocked = false, bassTimer = 0, hype = 1;
    function ensure() {
      if (ctx) return ctx;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch { return null; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.18;
      master.connect(ctx.destination);
      return ctx;
    }
    function unlock() {
      const c = ensure();
      if (!c) return;
      if (c.state === "suspended") c.resume().catch(() => {});
      unlocked = true;
    }
    function tone(freq, dur, type, gain, slide) {
      if (!unlocked || muted) return;
      const c = ensure(); if (!c) return;
      const t0 = c.currentTime;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || "square";
      o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    }
    function noise(dur, gain) {
      if (!unlocked || muted) return;
      const c = ensure(); if (!c) return;
      const n = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      const src = c.createBufferSource();
      const g = c.createGain();
      src.buffer = buf; g.gain.value = gain || 0.08;
      src.connect(g); g.connect(master); src.start();
    }
    return {
      unlock,
      muted: () => muted,
      setMute(v) {
        muted = !!v;
        if (master) master.gain.value = muted ? 0 : 0.18;
        const s = loadSave(); s.mute = muted; writeSave(s);
      },
      toggle() { this.setMute(!muted); return muted; },
      note(i, crit) {
        const f = PENTA[(i + (crit ? 4 : 0)) % PENTA.length] * (crit ? 2 : 1);
        tone(f, crit ? 0.16 : 0.1, "square", crit ? 0.14 : 0.09);
        return NOTE_NAMES[i % NOTE_NAMES.length] + (crit ? "!" : "");
      },
      wave() { tone(392, 0.28, "sawtooth", 0.08, 784); tone(523.25, 0.22, "triangle", 0.06); },
      whistle() { tone(880, 0.35, "sine", 0.07, 420); },
      piano() {
        [110, 116.5, 130.8, 146.8, 155.6].forEach((f, i) => tone(f, 0.55, i % 2 ? "sawtooth" : "square", 0.1));
        noise(0.28, 0.12);
      },
      dash() { tone(329.63, 0.08, "triangle", 0.07, 523.25); },
      hit() { tone(146.8, 0.09, "square", 0.08); },
      pickup() { tone(523.25, 0.08, "triangle", 0.07); tone(659.25, 0.1, "triangle", 0.06); },
      honk() { tone(196, 0.18, "sawtooth", 0.1, 174); tone(246.9, 0.16, "square", 0.06); },
      bell() { tone(784, 0.25, "triangle", 0.08); tone(988, 0.18, "sine", 0.05); },
      vinyl() { tone(220, 0.06, "square", 0.05); },
      bass() { tone(55, 0.28, "sine", 0.16, 42); noise(0.12, 0.05); },
      level() { [329.63, 392, 523.25, 659.25].forEach((f, i) => setTimeout(() => tone(f, 0.12, "triangle", 0.08), i * 70)); },
      setHype(h) { hype = h; },
      pulse(dt) {
        if (!unlocked || muted || hype < 2) return;
        bassTimer -= dt;
        if (bassTimer <= 0) {
          bassTimer = hype >= 4 ? 0.38 : hype >= 3 ? 0.5 : 0.66;
          tone(55 * (hype >= 3 ? 1.5 : 1), 0.16, "sine", 0.05 + hype * 0.015);
        }
      },
      suspend() { if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); },
      resume() { if (ctx && unlocked && ctx.state === "suspended") ctx.resume().catch(() => {}); },
      close() {
        if (!ctx) return;
        try { ctx.close(); } catch {}
        ctx = null; master = null; unlocked = false;
      },
    };
  }

  const UPGRADES = [
    { id: "spread", name: "Power Chord", hint: "Guitar fires a 3-note spread.", max: 3 },
    { id: "pierce", name: "Piercing Solo", hint: "Notes punch through one extra foe.", max: 3 },
    { id: "crit", name: "Crit Pitch", hint: "Higher chance to land a sharp crit.", max: 4 },
    { id: "tempo", name: "Tempo", hint: "Faster guitar fire rate.", max: 5 },
    { id: "hp", name: "Caffeine Tolerance", hint: "+20 max HP and a sip of heal.", max: 5 },
    { id: "speed", name: "Float Speed", hint: "Move quicker across the plaza.", max: 4 },
    { id: "dash", name: "Dash Cooldown", hint: "Dash comes back sooner.", max: 4 },
    { id: "magnet", name: "Fanbase Magnet", hint: "XP notes fly in from farther away.", max: 4 },
    { id: "wave", name: "Belt It", hint: "Sonic wave hits harder and wider.", max: 3 },
    { id: "piano", name: "Concert Grand", hint: "Piano cooldown drops, smash grows.", max: 3 },
    { id: "vinyl", name: "Orbiting Vinyls", hint: "Records circle you and slice packs.", max: 3 },
    { id: "bass", name: "808 Bass Drop", hint: "A sub-bass shockwave stuns crowds.", max: 3 },
  ];
  const NODS = [
    "York U night-class energy.",
    "Abanico would clap on the 1.",
    "PHONKENSTEIN wants this louder.",
    "Keep it in the 6ix.",
  ];
  const ALBUMS = [
    { id: "202", title: "202", src: "assets/albums/202.jpg" },
    { id: "forgotten-dreams", title: "Forgotten Dreams", src: "assets/albums/forgotten-dreams.jpg" },
    { id: "the-deaf-magician", title: "The Deaf Magician", src: "assets/albums/the-deaf-magician.jpg" },
    { id: "between-notes", title: "Between Notes", src: "assets/albums/between-notes.jpg" },
  ];
  const albumImgs = ALBUMS.map((a) => {
    const img = new Image();
    img.decoding = "async";
    img.src = a.src;
    return img;
  });
  function albumReady(i) {
    const img = albumImgs[i];
    return img && img.complete && img.naturalWidth;
  }

  function mount(body) {
    if (!body) return () => {};
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = !!body.closest(".os-phone") || matchMedia("(pointer: coarse)").matches;
    const save = loadSave();
    const audio = makeAudio();
    audio.setMute(save.mute);
    const sprite = makeSprite();

    body.innerHTML =
      '<div class="sixjam" tabindex="0" role="application" aria-label="6ix Jam">' +
      '<div class="sixjam-stage"><canvas width="320" height="180" aria-hidden="true"></canvas>' +
      '<div class="sixjam-hud">' +
      '<div class="sixjam-hud-top"><div class="sixjam-stat"><span class="sixjam-kicker">HP</span><div class="sixjam-bar hp"><i data-hp></i></div>' +
      '<span class="sixjam-kicker">XP</span><div class="sixjam-bar xp"><i data-xp></i></div></div>' +
      '<div class="sixjam-stat sixjam-hype"><span class="sixjam-kicker">Hype</span><b data-hype>1x</b><span class="sixjam-read" data-score>0</span></div></div>' +
      '<div class="sixjam-boss" hidden data-boss><span class="sixjam-kicker" data-boss-name></span><div class="sixjam-bar boss"><i data-boss-hp></i></div></div>' +
      '<div class="sixjam-hud-bot"><span class="sixjam-read" data-wave>Wave 1</span>' +
      '<button type="button" class="sixjam-mute" data-mute>M mute</button>' +
      '<span class="sixjam-read" data-piano>Piano ready</span></div></div>' +
      '<div class="sixjam-banner" hidden data-banner></div>' +
      '<div class="sixjam-aura" hidden data-aura></div>' +
      '<div class="sixjam-toast" hidden data-toast><img data-toast-art alt=""><span data-toast-msg></span></div>' +
      '<div class="sixjam-overlay" data-title><div class="sixjam-card"><h2>6ix Jam</h2>' +
      "<p>Downtown plaza. Guitar, a high note, and a cartoon piano. Best " + save.best + " · wave " + save.wave + ".</p>" +
      '<div class="sixjam-actions"><button type="button" class="sixjam-btn primary" data-start>Play</button></div></div></div>' +
      '<div class="sixjam-overlay" hidden data-pause><div class="sixjam-card"><h2>Paused</h2><p>P or Esc resumes. The window close still quits.</p>' +
      '<div class="sixjam-actions"><button type="button" class="sixjam-btn primary" data-resume>Resume</button></div></div></div>' +
      '<div class="sixjam-overlay" hidden data-picks></div>' +
      '<div class="sixjam-overlay" hidden data-over><div class="sixjam-card"><h2>Set over</h2><p data-over-copy></p>' +
      '<div class="sixjam-actions"><button type="button" class="sixjam-btn primary" data-retry>Encore</button></div></div></div>' +
      '<div class="sixjam-touch"' + (phone ? "" : " hidden") + " data-touch>" +
      '<div class="sixjam-stick" data-stick><div class="sixjam-knob" data-knob></div></div>' +
      '<div class="sixjam-pads"><button type="button" class="sixjam-pad" data-dash>DASH</button>' +
      '<button type="button" class="sixjam-pad piano" data-piano-btn>PIANO</button></div></div></div></div>';

    const root = body.querySelector(".sixjam");
    const stage = body.querySelector(".sixjam-stage");
    const cv = body.querySelector("canvas");
    const g = cv.getContext("2d");
    g.imageSmoothingEnabled = false;
    const ui = {
      hp: body.querySelector("[data-hp]"),
      xp: body.querySelector("[data-xp]"),
      hype: body.querySelector("[data-hype]"),
      score: body.querySelector("[data-score]"),
      wave: body.querySelector("[data-wave]"),
      piano: body.querySelector("[data-piano]"),
      mute: body.querySelector("[data-mute]"),
      boss: body.querySelector("[data-boss]"),
      bossName: body.querySelector("[data-boss-name]"),
      bossHp: body.querySelector("[data-boss-hp]"),
      banner: body.querySelector("[data-banner]"),
      aura: body.querySelector("[data-aura]"),
      toast: body.querySelector("[data-toast]"),
      toastArt: body.querySelector("[data-toast-art]"),
      toastMsg: body.querySelector("[data-toast-msg]"),
      title: body.querySelector("[data-title]"),
      pause: body.querySelector("[data-pause]"),
      picks: body.querySelector("[data-picks]"),
      over: body.querySelector("[data-over]"),
      overCopy: body.querySelector("[data-over-copy]"),
      touch: body.querySelector("[data-touch]"),
    };

    const keys = new Set();
    let mouse = { x: 0, y: 0, used: false, down: false };
    let stick = { x: 0, y: 0, on: false };
    let dead = false, raf = 0, last = 0, accHitstop = 0;
    let paused = true, userPaused = false, picking = false, over = false, started = false;
    let viewW = 320, viewH = 180, scale = 2;
    let camX = 0, camY = 0, shake = 0;
    const SKY = 72;
    let bannerT = 0, toastT = 0, pianoTimer = 0, secret = "";
    const bmw = { on: false, t: 5, x: -40 };

    const state = {
      t: 0, wave: 1, waveT: 0, spawnT: 0, score: 0, xp: 0, need: 10, level: 1,
      hp: 100, maxHp: 100, hype: 1, combo: 0, comboT: 0,
      px: WORLD_W / 2, py: WORLD_H / 2 + 20, vx: 0, vy: 0, face: 1,
      dashT: 0, dashCd: 0, iframes: 0, pose: "idle", singT: 0, shredT: 0,
      fireT: 0, waveTm: 0, pianoCd: 0, bassTm: 0, vinylA: 0,
      rush: false, boss: null, split: false, pianoHits: 0, auraT: 0,
      ups: Object.create(null),
    };

    let enemies = [], notes = [], gems = [], fx = [], rings = [], keysFly = [], after = [], zones = [], feathers = [], sparks = [];
    const cones = [];
    for (let i = 0; i < 7; i++) cones.push({ x: 70 + (i * 73) % 430, y: 110 + (i * 47) % 170, r: 7 });

    const car = { state: "idle", t: 8, x: -80, warn: 0, near: false };

    function up(id) { return state.ups[id] | 0; }
    function stats() {
      return {
        speed: 78 + up("speed") * 10,
        dashCd: Math.max(0.38, 0.95 - up("dash") * 0.12),
        fire: Math.max(0.12, 0.34 - up("tempo") * 0.035),
        dmg: 11 + state.level,
        spread: up("spread"),
        pierce: up("pierce"),
        crit: 0.08 + up("crit") * 0.07,
        magnet: 46 + up("magnet") * 16,
        waveR: 42 + up("wave") * 10,
        waveD: 16 + up("wave") * 8,
        pianoR: 38 + up("piano") * 8,
        pianoCd: Math.max(4.2, 8.2 - up("piano") * 1.2),
        vinyls: up("vinyl"),
        bass: up("bass"),
      };
    }

    function fit() {
      const bw = Math.max(160, stage.clientWidth);
      const bh = Math.max(120, stage.clientHeight);
      scale = Math.max(1, Math.floor(Math.min(bw / 180, bh / 160)));
      if (bw / 320 >= 2 && bh / 180 >= 2) scale = Math.max(scale, Math.min(Math.floor(bw / 320), Math.floor(bh / 180)));
      viewW = Math.max(180, Math.floor(bw / scale));
      viewH = Math.max(140, Math.floor(bh / scale));
      cv.width = viewW; cv.height = viewH;
      cv.style.width = viewW * scale + "px";
      cv.style.height = viewH * scale + "px";
      g.imageSmoothingEnabled = false;
    }

    function sayBanner(text, rush) {
      ui.banner.hidden = false;
      ui.banner.textContent = text;
      ui.banner.classList.toggle("rush", !!rush);
      bannerT = 2.1;
    }
    function quip(text) {
      if (!text) return;
      fx.push({ kind: "quip", x: state.px, y: state.py - 28, text, life: 1.1 });
    }
    function showToast(album, line) {
      ui.toast.hidden = false;
      ui.toastArt.src = album.src;
      ui.toastArt.alt = album.title;
      ui.toastMsg.textContent = line;
      toastT = 2.6;
    }
    function feedSecret(k) {
      if (!k || k.length !== 1) return;
      if (!( !started || userPaused )) return;
      secret = (secret + k).slice(-4);
      if (secret === "aegb" || secret === "aegh") {
        secret = "";
        state.auraT = 6;
        ui.aura.hidden = false;
        quip("A · E · G · H!");
        sayBanner("A · E · G · H!");
        audio.unlock();
        audio.level();
      }
    }
    function drawCover(i, x, y, size, world) {
      if (!albumReady(i)) return;
      g.imageSmoothingEnabled = false;
      const dx = world ? sx(x) : (x | 0);
      const dy = world ? sy(y) : (y | 0);
      g.drawImage(albumImgs[i], dx, dy, size, size);
    }

    function spawnEnemy(kind, x, y, elite) {
      const rush = state.rush ? 1 : 0;
      const wave = state.wave;
      const base = {
        raccoon: { hp: 16, spd: 46, r: 6, dmg: 8, xp: 2 },
        bot: { hp: 26, spd: 28, r: 7, dmg: 9, xp: 3 },
        goose: { hp: 48, spd: 34, r: 9, dmg: 14, xp: 6 },
        tank: { hp: 70, spd: 18, r: 10, dmg: 12, xp: 7 },
        mega: { hp: 420, spd: 30, r: 16, dmg: 16, xp: 40 },
        monolith: { hp: 560, spd: 16, r: 18, dmg: 14, xp: 50 },
        shard: { hp: 90, spd: 40, r: 10, dmg: 12, xp: 10 },
      }[kind];
      const hpMul = 1 + (wave - 1) * 0.12 + rush * 0.55 + (elite ? 0.4 : 0);
      const spdMul = 1 + (wave - 1) * 0.04 + rush * 0.22;
      enemies.push({
        kind, x, y, vx: 0, vy: 0,
        hp: Math.round(base.hp * hpMul), max: Math.round(base.hp * hpMul),
        spd: base.spd * spdMul, r: base.r, dmg: Math.round(base.dmg * (1 + rush * 0.25)),
        xp: base.xp, elite: !!elite, shield: rush && (kind === "bot" || kind === "tank") && Math.random() < 0.45 ? 18 : 0,
        flash: 0, squash: 1, stun: 0, telegraph: 0, dive: 0, shoot: rand(0.6, 1.6),
        honk: 0, splitDone: false,
      });
    }
    function edgeSpawn() {
      const side = (Math.random() * 4) | 0;
      if (side === 0) return { x: rand(8, WORLD_W - 8), y: 92 };
      if (side === 1) return { x: rand(8, WORLD_W - 8), y: WORLD_H - 8 };
      if (side === 2) return { x: 8, y: rand(92, WORLD_H - 8) };
      return { x: WORLD_W - 8, y: rand(92, WORLD_H - 8) };
    }

    function startWave(n) {
      state.wave = n;
      state.waveT = 0;
      state.spawnT = 0.4;
      state.boss = null;
      ui.boss.hidden = true;
      if (n === 4 && !state.rush) {
        state.rush = true;
        sayBanner("RUSH HOUR OVERDRIVE", true);
      } else sayBanner(n > 5 ? "ENCORE " + n : "WAVE " + n);
      if (n === 5 && window.Achievements) Achievements.unlock("rush-hour");
      if (n === 3) {
        const p = { x: WORLD_W / 2, y: 100 };
        spawnEnemy("mega", p.x, p.y, true);
        state.boss = enemies[enemies.length - 1];
        ui.boss.hidden = false;
        ui.bossName.textContent = "Mega Goose, King of Queen West";
      }
      if (n === 5) {
        spawnEnemy("monolith", WORLD_W / 2, 104, true);
        state.boss = enemies[enemies.length - 1];
        state.split = false;
        ui.boss.hidden = false;
        ui.bossName.textContent = "The Legacy Monolith";
      }
    }

    function resetRun() {
      Object.assign(state, {
        t: 0, wave: 1, waveT: 0, spawnT: 0, score: 0, xp: 0, need: 10, level: 1,
        hp: 100, maxHp: 100, hype: 1, combo: 0, comboT: 0,
        px: WORLD_W / 2, py: WORLD_H / 2 + 20, vx: 0, vy: 0, face: 1,
        dashT: 0, dashCd: 0, iframes: 0, pose: "idle", singT: 0, shredT: 0,
        fireT: 0, waveTm: 1.2, pianoCd: 0, bassTm: 2, vinylA: 0,
        rush: false, boss: null, split: false, pianoHits: 0, auraT: state.auraT || 0, ups: Object.create(null),
      });
      enemies = []; notes = []; gems = []; fx = []; rings = []; keysFly = []; after = []; zones = []; feathers = []; sparks = [];
      car.state = "idle"; car.t = 7; car.x = -80; car.near = false;
      bmw.on = false; bmw.t = 4; bmw.x = -40;
      over = false; picking = false; userPaused = false; started = true; paused = false;
      ui.title.hidden = true; ui.pause.hidden = true; ui.picks.hidden = true; ui.over.hidden = true;
      startWave(1);
      audio.unlock(); audio.resume();
      root.focus({ preventScroll: true });
    }

    function nearest(x, y) {
      let best = null, bd = 1e9;
      for (const e of enemies) {
        const d = dist(x, y, e.x, e.y);
        if (d < bd) { bd = d; best = e; }
      }
      return best;
    }
    function densest() {
      if (!enemies.length) return { x: state.px, y: state.py };
      let best = enemies[0], score = -1;
      for (const e of enemies) {
        let n = 0;
        for (const o of enemies) if (dist(e.x, e.y, o.x, o.y) < 36) n++;
        if (n > score) { score = n; best = e; }
      }
      return best;
    }

    function hurt(e, dmg, tag, crit) {
      if (e.hp <= 0) return;
      if (e.shield > 0) {
        e.shield -= dmg;
        fx.push({ kind: "num", x: e.x, y: e.y - 8, text: "TING", life: 0.6, col: "#93b6ff" });
        if (e.shield > 0) return;
        dmg = Math.max(1, -e.shield);
      }
      e.hp -= dmg;
      e.flash = 0.08;
      e.squash = 1.25;
      const label = crit ? "CRIT!" : (tag || String(dmg | 0));
      fx.push({ kind: "num", x: e.x + rand(-4, 4), y: e.y - 10, text: label, life: 0.7, col: crit ? "#e2b25a" : "#f4efe4" });
      if (e.hp <= 0) kill(e);
    }
    function kill(e) {
      e.hp = 0;
      state.combo += 1;
      state.comboT = 2.2;
      const h = state.combo > 18 ? 4 : state.combo > 10 ? 3 : state.combo > 4 ? 2 : 1;
      if (h > state.hype) state.hype = h;
      audio.setHype(state.hype);
      state.score += Math.round(10 * state.hype * (e.elite ? 3 : 1));
      const roll = Math.random();
      const kind = roll < 0.018 ? "crate" : roll < 0.078 ? "coffee" : roll < 0.108 ? "gold" : "xp";
      gems.push({ x: e.x, y: e.y, vx: rand(-20, 20), vy: rand(-30, -8), kind, v: e.xp, album: kind === "crate" ? (Math.random() * ALBUMS.length) | 0 : 0 });
      for (let i = 0; i < (reduce ? 3 : 8); i++) fx.push({ kind: "bit", x: e.x, y: e.y, vx: rand(-50, 50), vy: rand(-60, -10), life: 0.45, col: e.kind === "goose" || e.kind === "mega" ? "#f4efe4" : "#57d184" });
      if (e.kind === "mega" || e.kind === "monolith") {
        quip("encore!");
        if (e.kind === "monolith" && window.Achievements) Achievements.unlock("king-6ix");
      }
    }
    function hitPlayer(dmg) {
      if (state.iframes > 0 || state.dashT > 0 || over) return;
      state.hp -= dmg;
      state.iframes = 0.85;
      state.hype = 1; state.combo = 0;
      audio.hit();
      shake = reduce ? 0 : 5;
      if (state.hp <= 0) endRun(false);
    }
    function endRun(won) {
      over = true; paused = true;
      const s = loadSave();
      s.best = Math.max(s.best, state.score);
      s.wave = Math.max(s.wave, state.wave);
      writeSave(s);
      ui.over.hidden = false;
      ui.overCopy.textContent = (won ? "Wave 5 cleared. " : "") + "Score " + state.score + " · wave " + state.wave + " · best " + s.best + ".";
      audio.suspend();
    }

    function fireGuitar() {
      const st = stats();
      let ang = 0;
      if (mouse.used && !phone) ang = Math.atan2(mouse.y - state.py, mouse.x - state.px);
      else {
        const t = nearest(state.px, state.py);
        if (!t) return;
        ang = Math.atan2(t.y - state.py, t.x - state.px);
      }
      const n = 1 + st.spread;
      for (let i = 0; i < n; i++) {
        const a = ang + (i - (n - 1) / 2) * 0.18;
        const crit = Math.random() < st.crit;
        notes.push({ x: state.px, y: state.py - 8, vx: Math.cos(a) * 210, vy: Math.sin(a) * 210, life: 0.9, dmg: st.dmg * (crit ? 1.8 : 1), pierce: st.pierce, crit, glyph: crit ? "♫" : "♪", hit: new Set() });
        audio.note((Math.random() * PENTA.length) | 0, crit);
      }
      state.pose = "shred"; state.shredT = 0.16;
    }
    function sonic() {
      const st = stats();
      rings.push({ x: state.px, y: state.py, r: 8, max: st.waveR, dmg: st.waveD, hit: new Set() });
      state.pose = "sing"; state.singT = 0.35;
      audio.wave();
    }
    function pianoDrop() {
      if (state.pianoCd > 0 || paused || over) return;
      const st = stats();
      const t = densest();
      state.pianoCd = st.pianoCd;
      state.pianoHits = 0;
      audio.whistle();
      fx.push({ kind: "reticle", x: t.x, y: t.y, life: 0.55 });
      fx.push({ kind: "rope", x: t.x, y: t.y, life: 0.55 });
      pianoTimer = setTimeout(() => {
        pianoTimer = 0;
        if (dead || over) return;
        audio.piano();
        accHitstop = 0.03;
        shake = reduce ? 0 : 8;
        fx.push({ kind: "dust", x: t.x, y: t.y, life: 0.5 });
        for (let i = 0; i < 8; i++) keysFly.push({ x: t.x, y: t.y, vx: rand(-70, 70), vy: rand(-90, -20), life: 0.7, w: Math.random() < 0.3 });
        let n = 0;
        for (const e of enemies) {
          if (dist(e.x, e.y, t.x, t.y) < st.pianoR + e.r) {
            hurt(e, 48 + state.level * 4, "♭", false);
            e.stun = 0.4;
            n++;
          }
        }
        if (n >= 5 && window.Achievements) Achievements.unlock("piano-mover");
        quip("flat!");
      }, 550);
    }
    function dash() {
      const st = stats();
      if (state.dashCd > 0 || state.dashT > 0) return;
      let dx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.x;
      let dy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0) + stick.y;
      if (!dx && !dy) dx = state.face;
      const m = Math.hypot(dx, dy) || 1;
      state.vx = dx / m * 240; state.vy = dy / m * 240;
      state.dashT = 0.14; state.dashCd = st.dashCd; state.iframes = Math.max(state.iframes, 0.18);
      state.pose = "dash";
      audio.dash();
      if (Math.random() < 0.35) quip("not today!");
      if (car.state === "run") {
        const mid = TRACK_Y + TRACK_H / 2;
        const close = Math.abs(state.py - mid) < 22 && state.px > car.x - 22 && state.px < car.x + 86;
        const hit = Math.abs(state.py - mid) < 12 && state.px > car.x && state.px < car.x + 64;
        if (close && !hit && !car.near) {
          car.near = true;
          state.score += 250;
          quip("504 CLOSE CALL!");
          sayBanner("504 CLOSE CALL!");
        }
      }
    }

    function offerLevel() {
      picking = true; paused = true;
      audio.level();
      const pool = UPGRADES.filter((u) => (state.ups[u.id] | 0) < u.max);
      const picks = [];
      while (picks.length < 3 && pool.length) picks.push(pool.splice((Math.random() * pool.length) | 0, 1)[0]);
      ui.picks.hidden = false;
      ui.picks.innerHTML = '<div class="sixjam-picks">' + picks.map((p, i) =>
        '<button type="button" class="sixjam-pick" data-up="' + p.id + '"><b>' + p.name + "</b><small>" + p.hint + "</small> <small>" + NODS[(state.level + i) % NODS.length] + "</small></button>"
      ).join("") + "</div>";
      ui.picks.querySelectorAll("[data-up]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.up;
          state.ups[id] = (state.ups[id] | 0) + 1;
          if (id === "hp") { state.maxHp += 20; state.hp = Math.min(state.maxHp, state.hp + 20); }
          ui.picks.hidden = true; picking = false; paused = userPaused;
        });
      });
    }

    function blocked(x, y, r) {
      if (x < 10 + r || y < 88 + r || x > WORLD_W - 10 - r || y > WORLD_H - 10 - r) return true;
      for (const c of cones) if (dist(x, y, c.x, c.y) < r + c.r) return true;
      return false;
    }

    function update(dt) {
      const st = stats();
      state.t += dt;
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) ui.banner.hidden = true; }
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) ui.toast.hidden = true; }
      if (state.auraT > 0) { state.auraT -= dt; if (state.auraT <= 0) ui.aura.hidden = true; }
      bmw.t -= dt;
      if (!bmw.on && bmw.t <= 0) { bmw.on = true; bmw.x = -36; }
      if (bmw.on) { bmw.x += 62 * dt; if (bmw.x > WORLD_W + 24) { bmw.on = false; bmw.t = rand(12, 20); } }
      if (shake > 0) shake = Math.max(0, shake - dt * 18);
      state.iframes = Math.max(0, state.iframes - dt);
      state.dashCd = Math.max(0, state.dashCd - dt);
      state.pianoCd = Math.max(0, state.pianoCd - dt);
      state.comboT -= dt;
      if (state.comboT <= 0) { state.combo = 0; state.hype = Math.max(1, state.hype - dt * 0.4); }
      audio.setHype(state.hype | 0);
      audio.pulse(dt);

      let ix = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0) + stick.x;
      let iy = (keys.has("s") || keys.has("arrowdown") ? 1 : 0) - (keys.has("w") || keys.has("arrowup") ? 1 : 0) + stick.y;
      const mag = Math.hypot(ix, iy);
      if (mag > 1) { ix /= mag; iy /= mag; }
      let slow = 1;
      for (const z of zones) if (dist(state.px, state.py, z.x, z.y) < z.r) slow = 0.55;
      if (state.dashT > 0) {
        state.dashT -= dt;
        if (!reduce) after.push({ x: state.px, y: state.py, face: state.face, life: 0.18 });
      } else {
        state.vx = ix * st.speed * slow;
        state.vy = iy * st.speed * slow;
      }
      if (ix) state.face = ix > 0 ? 1 : -1;
      let nx = state.px + state.vx * dt, ny = state.py + state.vy * dt;
      if (!blocked(nx, state.py, 7)) state.px = nx;
      if (!blocked(state.px, ny, 7)) state.py = ny;
      if (state.singT > 0) { state.singT -= dt; state.pose = "sing"; }
      else if (state.shredT > 0) { state.shredT -= dt; state.pose = "shred"; }
      else if (state.dashT > 0) state.pose = "dash";
      else state.pose = mag > 0.1 ? "idle" : "idle";

      state.fireT -= dt;
      if (state.fireT <= 0 && enemies.length) { fireGuitar(); state.fireT = st.fire; }
      state.waveTm -= dt;
      if (state.waveTm <= 0) { sonic(); state.waveTm = 3.6 - up("wave") * 0.25; }
      if (st.bass) {
        state.bassTm -= dt;
        if (state.bassTm <= 0) {
          state.bassTm = Math.max(2.2, 4.2 - st.bass * 0.5);
          audio.bass();
          rings.push({ x: state.px, y: state.py, r: 6, max: 34 + st.bass * 8, dmg: 10 + st.bass * 6, stun: 0.7, hit: new Set(), bass: true });
        }
      }
      if (st.vinyls) {
        state.vinylA += dt * 3.2;
        if (((state.t * 8) | 0) !== (((state.t - dt) * 8) | 0)) audio.vinyl();
      }

      /* streetcar */
      car.t -= dt;
      if (car.state === "idle" && car.t <= 0) { car.state = "warn"; car.t = 1.6; audio.bell(); }
      else if (car.state === "warn" && car.t <= 0) { car.state = "run"; car.x = -70; }
      else if (car.state === "run") {
        car.x += 210 * dt;
        if (Math.abs(state.py - (TRACK_Y + TRACK_H / 2)) < 12 && state.px > car.x && state.px < car.x + 64) hitPlayer(16);
        for (const e of enemies) {
          if (Math.abs(e.y - (TRACK_Y + TRACK_H / 2)) < 12 && e.x > car.x && e.x < car.x + 64) hurt(e, 40, "TTC", false);
        }
        if (car.x > WORLD_W + 20) { car.state = "idle"; car.t = rand(11, 16); car.near = false; }
      }

      /* waves */
      state.waveT += dt;
      const dur = state.wave <= 2 ? 26 : state.wave === 3 ? 22 : 28;
      if (!state.boss && state.waveT > dur) startWave(state.wave + 1);
      if (state.boss && state.boss.hp <= 0) {
        if (state.wave === 5 && window.Achievements) Achievements.unlock("king-6ix");
        state.boss = null; ui.boss.hidden = true;
        startWave(state.wave + 1);
      }
      state.spawnT -= dt;
      if (state.spawnT <= 0 && enemies.length < 70) {
        const rush = state.rush;
        const pack = state.wave === 1 ? 2 : state.wave === 2 ? 3 : rush ? 4 : 3;
        for (let i = 0; i < pack; i++) {
          const p = edgeSpawn();
          const r = Math.random();
          let kind = "raccoon";
          if (state.wave >= 2 && r > 0.55) kind = "bot";
          if (state.wave >= 2 && r > 0.78) kind = "goose";
          if (state.wave >= 3 && r > 0.88) kind = "tank";
          if (rush && r > 0.7) kind = r > 0.88 ? "goose" : "bot";
          spawnEnemy(kind, p.x, p.y, rush && Math.random() < 0.25);
        }
        state.spawnT = rush ? 0.85 : state.wave === 1 ? 1.35 : 1.1;
      }

      /* enemies */
      for (const e of enemies) {
        if (e.hp <= 0) continue;
        e.flash = Math.max(0, e.flash - dt);
        e.squash = lerp(e.squash, 1, 1 - Math.pow(0.001, dt));
        e.stun = Math.max(0, e.stun - dt);
        if (e.stun > 0) continue;
        const dx = state.px - e.x, dy = state.py - e.y, d = Math.hypot(dx, dy) || 1;
        if (e.kind === "goose" || e.kind === "mega") {
          e.honk -= dt;
          if (e.dive > 0) {
            e.dive -= dt;
            e.x += e.vx * dt; e.y += e.vy * dt;
          } else if (e.telegraph > 0) {
            e.telegraph -= dt;
            if (e.telegraph <= 0) {
              e.dive = e.kind === "mega" ? 0.55 : 0.42;
              e.vx = dx / d * (e.kind === "mega" ? 210 : 180);
              e.vy = dy / d * (e.kind === "mega" ? 210 : 180);
            }
          } else {
            e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt;
            if (d < 90 && e.honk <= 0) { e.telegraph = 0.55; e.honk = 2.4; audio.honk(); if (e.kind === "mega") {
              for (let i = 0; i < 8; i++) feathers.push({ x: e.x, y: e.y, vx: Math.cos(i / 8 * Math.PI * 2) * 90, vy: Math.sin(i / 8 * Math.PI * 2) * 90, life: 1.4 });
            } }
          }
        } else if (e.kind === "bot" || e.kind === "shard") {
          e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt;
          e.shoot -= dt;
          if (e.shoot <= 0 && d < 150) {
            e.shoot = state.rush ? 1.1 : 1.6;
            sparks.push({ x: e.x, y: e.y, vx: dx / d * 110, vy: dy / d * 110, life: 1.3 });
          }
        } else if (e.kind === "tank" || e.kind === "monolith") {
          e.x += dx / d * e.spd * dt; e.y += dy / d * e.spd * dt;
          e.shoot -= dt;
          if (e.shoot <= 0) {
            e.shoot = 3.2;
            zones.push({ x: e.x, y: e.y, r: 22, life: 4.5 });
            cones.push({ x: e.x + rand(-10, 10), y: e.y + rand(-8, 8), r: 6 });
          }
          if (e.kind === "monolith" && !state.split && e.hp < e.max * 0.5) {
            state.split = true;
            spawnEnemy("shard", e.x - 16, e.y, true);
            spawnEnemy("shard", e.x + 16, e.y, true);
            spawnEnemy("shard", e.x, e.y + 14, true);
          }
        } else {
          e.x += dx / d * e.spd * dt + Math.sin(state.t * 8 + e.x) * 10 * dt;
          e.y += dy / d * e.spd * dt;
        }
        e.x = clamp(e.x, 8, WORLD_W - 8);
        e.y = clamp(e.y, 88, WORLD_H - 8);
        if (d < e.r + 8) hitPlayer(e.dmg);
      }
      enemies = enemies.filter((e) => e.hp > 0);

      for (const n of notes) {
        n.x += n.vx * dt; n.y += n.vy * dt; n.life -= dt;
        for (const e of enemies) {
          if (n.hit.has(e) || e.hp <= 0) continue;
          if (dist(n.x, n.y, e.x, e.y) < e.r + 4) {
            n.hit.add(e);
            hurt(e, n.dmg, n.crit ? "CRIT!" : NOTE_NAMES[(Math.random() * 5) | 0], n.crit);
            if (n.pierce > 0) n.pierce--;
            else n.life = 0;
          }
        }
      }
      notes = notes.filter((n) => n.life > 0);

      for (const r of rings) {
        r.r += 90 * dt;
        for (const e of enemies) {
          if (r.hit.has(e)) continue;
          if (Math.abs(dist(r.x, r.y, e.x, e.y) - r.r) < 8) {
            r.hit.add(e);
            hurt(e, r.dmg, r.bass ? "808" : "AH", false);
            const d = dist(r.x, r.y, e.x, e.y) || 1;
            e.x += (e.x - r.x) / d * 16; e.y += (e.y - r.y) / d * 16;
            if (r.stun) e.stun = r.stun;
            if (e.shield) e.shield = 0;
          }
        }
      }
      rings = rings.filter((r) => r.r < r.max);

      if (st.vinyls) {
        for (let i = 0; i < st.vinyls; i++) {
          const a = state.vinylA + i * (Math.PI * 2 / st.vinyls);
          const vx = state.px + Math.cos(a) * 22, vy = state.py + Math.sin(a) * 14;
          for (const e of enemies) if (dist(vx, vy, e.x, e.y) < e.r + 5) hurt(e, 8 * dt * 12, "LP", false);
        }
      }

      for (const gem of gems) {
        gem.vy += 40 * dt; gem.x += gem.vx * dt; gem.y += gem.vy * dt; gem.vx *= 0.96;
        const d = dist(gem.x, gem.y, state.px, state.py);
        if (d < st.magnet) { gem.x = lerp(gem.x, state.px, 0.18); gem.y = lerp(gem.y, state.py, 0.18); }
        if (d < 10) {
          gem.got = true;
          audio.pickup();
          if (gem.kind === "coffee") state.hp = Math.min(state.maxHp, state.hp + 22);
          else if (gem.kind === "gold") gems.forEach((o) => { o.x = state.px; o.y = state.py; });
          else if (gem.kind === "crate") {
            const album = ALBUMS[gem.album] || ALBUMS[0];
            const line = Math.random() < 0.5 ? "Found: " + album.title : "Now spinning: " + album.title;
            showToast(album, line);
            state.hype = Math.min(4, (state.hype | 0) + 2);
            state.comboT = 4;
            state.score += 120;
            quip(album.title);
            if (window.Achievements) Achievements.unlock("crate-digger");
          } else {
            state.xp += gem.v * state.hype;
            if (state.xp >= state.need) {
              state.xp -= state.need; state.level++; state.need = Math.round(state.need * 1.35 + 4);
              offerLevel();
            }
          }
        }
      }
      gems = gems.filter((g) => !g.got);

      feathers.forEach((f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.life -= dt; if (dist(f.x, f.y, state.px, state.py) < 8) hitPlayer(8); });
      feathers = feathers.filter((f) => f.life > 0);
      sparks.forEach((s) => { s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt; if (dist(s.x, s.y, state.px, state.py) < 7) hitPlayer(7); });
      sparks = sparks.filter((s) => s.life > 0);
      zones.forEach((z) => { z.life -= dt; });
      zones = zones.filter((z) => z.life > 0);
      fx.forEach((p) => { p.life -= dt; if (p.vy != null) { p.x += (p.vx || 0) * dt; p.y += p.vy * dt; p.vy += 80 * dt; } else p.y -= 12 * dt; });
      fx = fx.filter((p) => p.life > 0);
      keysFly.forEach((k) => { k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 140 * dt; k.life -= dt; });
      keysFly = keysFly.filter((k) => k.life > 0);
      after.forEach((a) => { a.life -= dt; });
      after = after.filter((a) => a.life > 0);

      camX = clamp(state.px - viewW / 2, 0, Math.max(0, WORLD_W - viewW));
      camY = clamp(state.py - (viewH - SKY) / 2, 86, Math.max(86, WORLD_H - (viewH - SKY)));
    }

    function sx(x) { return (x - camX) | 0; }
    function sy(y) { return (y - camY + SKY) | 0; }
    function px(x, y, c, w, h) { g.fillStyle = c; g.fillRect(sx(x), sy(y), w || 1, h || 1); }

    function drawWorld() {
      const pal = sprite.palette();
      g.fillStyle = "#0b1224";
      g.fillRect(0, 0, viewW, viewH);
      /* skyline stays pinned to the top of the view */
      g.fillStyle = "#152044";
      g.fillRect(0, 0, viewW, SKY);
      g.fillStyle = "#1c2c58";
      for (let i = 0; i < 18; i++) {
        const bx = ((i * 37 - camX * 0.3) % (viewW + 40)) - 20;
        const bh = 16 + (i * 13) % 28;
        g.fillRect(bx, SKY - bh, 16 + (i % 3) * 4, bh);
      }
      /* CN Tower stays in the desktop and phone skyline */
      const tx = 12, ty = 6;
      g.fillStyle = "#cfd6ea";
      g.fillRect(tx, ty + 16, 4, 48);
      g.fillRect(tx - 5, ty + 26, 14, 6);
      g.fillRect(tx + 1, ty, 2, 18);
      const blink = ((state.t * 2) | 0) % 2;
      g.fillStyle = blink ? "#ff4d4d" : "#7a1d1d";
      g.fillRect(tx + 1, ty, 2, 3);
      const shaft = 0.16 + state.hype * 0.1;
      g.fillStyle = "rgba(255,80,80," + shaft + ")";
      g.fillRect(tx, ty + 3, 4, 58);
      /* Dundas ads + album billboards */
      const ads = [
        { t: "MERGIFY 4.6★", c: pal.accent },
        { album: 0 },
        { t: "ALLIN BEATS", c: pal.accent2 },
        { album: 1 },
        { t: "TTC DELAY", c: pal.cool },
        { album: 2 },
        { album: 3 },
      ];
      const spin = ((state.t / 3.4) | 0);
      const boardW = Math.min(50, Math.max(28, Math.floor((viewW - 78) / 3) - 4));
      const boardStart = Math.max(36, Math.floor((viewW - (boardW * 3 + 8)) / 2));
      for (let i = 0; i < 3; i++) {
        const ad = ads[(spin + i) % ads.length];
        const ax = boardStart + i * (boardW + 4);
        g.fillStyle = "#10182c"; g.fillRect(ax, 10, boardW, 28);
        g.fillStyle = pal.accent; g.fillRect(ax, 10, boardW, 2);
        if (ad.album != null) drawCover(ad.album, ax + Math.max(2, ((boardW - 24) / 2) | 0), 12, Math.min(24, boardW - 4), false);
        else {
          g.fillStyle = ad.c;
          g.font = "7px monospace";
          g.fillText(ad.t, ax + 3, 28);
        }
      }
      const boardsEnd = boardStart + boardW * 3 + 8;
      if (boardsEnd + 42 < viewW) {
        g.fillStyle = "#8aa0c8";
        const domeX = viewW - 48;
        g.fillRect(domeX, 46, 36, 14);
        g.fillRect(domeX + 6, 40, 24, 8);
      }
      /* background road + 323i cameo */
      g.fillStyle = "#141a2c";
      g.fillRect(0, 74, viewW, 12);
      if (bmw.on) {
        const bx = (bmw.x - camX * 0.35) | 0;
        g.fillStyle = "#1c3f8a";
        g.fillRect(bx, 76, 22, 7);
        g.fillRect(bx + 4, 73, 12, 4);
        g.fillStyle = "#9ec0ff"; g.fillRect(bx + 5, 74, 4, 2); g.fillRect(bx + 11, 74, 4, 2);
        g.fillStyle = "#111"; g.fillRect(bx + 3, 82, 4, 2); g.fillRect(bx + 15, 82, 4, 2);
        g.fillStyle = pal.accent; g.font = "6px monospace"; g.fillText("323i", bx + 2, 72);
      }

      /* plaza */
      g.fillStyle = "#1a2238";
      g.fillRect(0, SKY, viewW, viewH);
      for (let y = 86; y < WORLD_H; y += 8) for (let x = 0; x < WORLD_W; x += 8) {
        if (((x + y) / 8) & 1) px(x, y, "#1e2944", 8, 8);
      }
      /* wet reflections */
      g.fillStyle = "rgba(147,182,255,0.08)";
      for (let i = 0; i < 12; i++) px(20 + i * 44, 120 + (i % 3) * 30, "rgba(147,182,255,0.10)", 18, 2);
      [["YORK U", 36, 96], ["ABANICO", 198, 102], ["PHONKENSTEIN", 348, 94]].forEach(([label, shopX, shopY]) => {
        px(shopX, shopY, "#10182c", 52, 12);
        px(shopX, shopY, pal.accent, 52, 1);
        g.fillStyle = pal.cool; g.font = "6px monospace";
        g.fillText(label, sx(shopX) + 2, sy(shopY) + 9);
      });

      /* tracks */
      px(0, TRACK_Y, "#3a3344", WORLD_W, TRACK_H);
      for (let x = 0; x < WORLD_W; x += 10) px(x, TRACK_Y + 6, "#8a8070", 6, 2);
      px(0, TRACK_Y + 4, "#c45a3a", WORLD_W, 1);
      px(0, TRACK_Y + 16, "#c45a3a", WORLD_W, 1);
      if (car.state === "warn") {
        g.fillStyle = ((state.t * 8) | 0) % 2 ? "#ffcf6b" : "#7a5a20";
        px(8, TRACK_Y - 6, g.fillStyle, 10, 4);
        px(WORLD_W - 18, TRACK_Y - 6, g.fillStyle, 10, 4);
      }
      if (car.state === "run") {
        px(car.x, TRACK_Y + 2, "#c4282d", 64, 16);
        px(car.x + 4, TRACK_Y + 5, "#f4efe4", 10, 6);
        px(car.x + 18, TRACK_Y + 5, "#f4efe4", 10, 6);
        px(car.x + 50, TRACK_Y + 6, "#ffcf6b", 8, 4);
      }

      cones.forEach((c) => {
        px(c.x - 3, c.y - 6, "#e36b1a", 6, 8);
        px(c.x - 4, c.y + 2, "#f4efe4", 8, 2);
        px(c.x - 1, c.y - 8, "#e36b1a", 2, 2);
      });
      zones.forEach((z) => {
        g.strokeStyle = "rgba(255,180,80,0.45)";
        g.beginPath(); g.arc(sx(z.x), sy(z.y), z.r, 0, Math.PI * 2); g.stroke();
      });

      gems.forEach((gem) => {
        if (gem.kind === "gold" || gem.kind === "crate") {
          px(gem.x - 5, gem.y - 5, gem.kind === "crate" ? "#2a2a32" : "#e2b25a", 10, 10);
          px(gem.x - 4, gem.y - 4, "#141419", 8, 8);
          drawCover(gem.kind === "crate" ? gem.album : ((state.t * 0.4) | 0) % ALBUMS.length, gem.x - 3, gem.y - 3, 6, true);
        } else {
          const col = gem.kind === "coffee" ? "#c48a4a" : pal.cool;
          px(gem.x - 2, gem.y - 2, col, 4, 4);
          px(gem.x - 1, gem.y - 3, "#fff", 2, 1);
        }
      });

      notes.forEach((n) => {
        g.fillStyle = n.crit ? pal.accent : pal.cool;
        g.font = "8px serif";
        g.fillText(n.glyph, sx(n.x), sy(n.y));
      });
      rings.forEach((r) => {
        g.strokeStyle = r.bass ? pal.accent2 : pal.cool;
        g.lineWidth = 1;
        g.beginPath(); g.arc(sx(r.x), sy(r.y), r.r, 0, Math.PI * 2); g.stroke();
      });
      feathers.forEach((f) => px(f.x, f.y, "#f4efe4", 2, 1));
      sparks.forEach((s) => { px(s.x, s.y, "#ff5a5a", 2, 2); g.fillStyle = "#ff5a5a"; g.font = "6px monospace"; g.fillText(";", sx(s.x), sy(s.y)); });

      enemies.forEach((e) => {
        const sx = e.squash, sy = 2 - e.squash;
        const flash = e.flash > 0;
        if (e.kind === "raccoon") {
          px(e.x - 5, e.y - 4 * sy, flash ? "#fff" : "#8a8f9a", 10 * sx, 8 * sy);
          px(e.x - 4, e.y - 6, "#2b2b33", 3, 3); px(e.x + 2, e.y - 6, "#2b2b33", 3, 3);
          px(e.x - 5, e.y - 1, "#d9a441", 10, 2);
        } else if (e.kind === "bot" || e.kind === "shard") {
          px(e.x - 6, e.y - 6, flash ? "#fff" : "#6d7493", 12, 10);
          px(e.x - 4, e.y - 4, "#ff5a5a", 3, 2); px(e.x + 1, e.y - 4, "#ff5a5a", 3, 2);
          g.fillStyle = "#ffb4b4"; g.font = "6px monospace"; g.fillText(e.kind === "shard" ? "50" : "404", sx(e.x) - 6, sy(e.y) + 8);
        } else if (e.kind === "goose" || e.kind === "mega") {
          const s = e.kind === "mega" ? 1.6 : 1;
          px(e.x - 6 * s, e.y - 4 * s, flash ? "#fff" : "#e8e2d4", 12 * s, 8 * s);
          px(e.x + 4 * s, e.y - 2 * s, "#e2b25a", 5 * s, 2);
          if (e.telegraph > 0) { g.strokeStyle = "#ff6b6b"; g.strokeRect(sx(e.x) - 10, sy(e.y) - 10, 20, 20); }
        } else if (e.kind === "tank") {
          px(e.x - 8, e.y - 7, flash ? "#fff" : "#c47a32", 16, 12);
          px(e.x - 3, e.y - 10, "#e36b1a", 6, 4);
        } else if (e.kind === "monolith") {
          px(e.x - 10, e.y - 16, flash ? "#fff" : "#3b4058", 20, 28);
          px(e.x - 6, e.y - 10, pal.cool, 12, 3);
          g.fillStyle = pal.accent; g.font = "6px monospace"; g.fillText("v1", sx(e.x) - 4, sy(e.y) + 4);
        }
        if (e.shield > 0) { g.strokeStyle = pal.cool; g.strokeRect(sx(e.x) - e.r - 2, sy(e.y) - e.r - 2, e.r * 2 + 4, e.r * 2 + 4); }
      });

      if (stVinyl()) {
        const n = stats().vinyls;
        for (let i = 0; i < n; i++) {
          const a = state.vinylA + i * (Math.PI * 2 / n);
          const vx = state.px + Math.cos(a) * 22, vy = state.py + Math.sin(a) * 14;
          px(vx - 5, vy - 5, "#141419", 10, 10);
          drawCover(i % ALBUMS.length, vx - 3, vy - 3, 6, true);
        }
      }

      after.forEach((a) => {
        g.globalAlpha = 0.35;
        const spr = sprite.paint("dash", state.t * 1000, a.face);
        blitSprite(g, spr, sx(a.x) - 30, sy(a.y) - 40, false);
        g.globalAlpha = 1;
      });

      /* shadow + Mini Ali */
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.beginPath(); g.ellipse(sx(state.px), sy(state.py) + 4, 12, 4, 0, 0, Math.PI * 2); g.fill();
      const iBlink = state.iframes > 0 && ((state.t * 16) | 0) % 2;
      if (!iBlink) {
        const spr = sprite.paint(state.pose, state.t * 1000, state.face);
        blitSprite(g, spr, sx(state.px) - 30, sy(state.py) - 42, state.iframes > 0.7);
      }
      if (state.auraT > 0) {
        g.fillStyle = pal.accent;
        g.font = "8px serif";
        for (let i = 0; i < 8; i++) {
          const a = state.t * 2.4 + i * 0.78;
          g.fillText(i % 2 ? "♪" : "♫", sx(state.px) + Math.cos(a) * 22, sy(state.py) - 10 + Math.sin(a) * 14);
        }
      }

      fx.forEach((p) => {
        if (p.kind === "num") { g.fillStyle = p.col; g.font = "7px monospace"; g.fillText(p.text, sx(p.x), sy(p.y)); }
        else if (p.kind === "quip" && p.text) {
          g.fillStyle = "#f4efe4"; g.fillRect(sx(p.x) - 2, sy(p.y) - 8, p.text.length * 5 + 6, 10);
          g.fillStyle = "#0b0e1c"; g.font = "7px monospace"; g.fillText(p.text, sx(p.x), sy(p.y));
        } else if (p.kind === "bit") px(p.x, p.y, p.col, 2, 2);
        else if (p.kind === "reticle") { g.strokeStyle = "#ff5a5a"; g.strokeRect(sx(p.x) - 10, sy(p.y) - 10, 20, 20); }
        else if (p.kind === "rope") { g.fillStyle = "#cfc9bd"; g.fillRect(sx(p.x), 0, 1, sy(p.y)); }
        else if (p.kind === "dust") { px(p.x - 16, p.y - 6, "#e9e4d8", 32, 10); px(p.x - 10, p.y - 18, "#2b2b33", 22, 14); px(p.x - 14, p.y - 8, "#f4efe4", 28, 3); }
      });
      keysFly.forEach((k) => px(k.x, k.y, k.w ? "#f4efe4" : "#1a1a1a", 4, 2));

      if (shake) {
        /* already drawn; camera jitter via overlay flash */
      }
    }
    function stVinyl() { return stats().vinyls > 0; }

    function paintHud() {
      ui.hp.style.width = clamp(state.hp / state.maxHp, 0, 1) * 100 + "%";
      ui.xp.style.width = clamp(state.xp / state.need, 0, 1) * 100 + "%";
      ui.hype.textContent = (state.hype | 0) + "x";
      ui.score.textContent = String(state.score);
      ui.wave.textContent = (state.rush ? "Rush · " : "") + "Wave " + state.wave + " · Lv " + state.level;
      ui.piano.textContent = state.pianoCd > 0 ? "Piano " + state.pianoCd.toFixed(1) + "s" : "Piano ready";
      ui.mute.textContent = audio.muted() ? "M muted" : "M mute";
      if (state.boss && state.boss.hp > 0) {
        ui.boss.hidden = false;
        ui.bossHp.style.width = clamp(state.boss.hp / state.boss.max, 0, 1) * 100 + "%";
      }
    }

    function frame(now) {
      if (dead) return;
      raf = requestAnimationFrame(frame);
      const host = body.closest(".os-win");
      const hidden = document.hidden || (host && host.hidden) || !body.isConnected;
      if (hidden) {
        paused = true;
        audio.suspend();
        last = now;
        return;
      }
      if (started && !over && !picking && !userPaused) {
        paused = false;
        audio.resume();
      }
      if (!last) last = now;
      let dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (accHitstop > 0) { accHitstop -= dt; dt = 0; }
      if (toastT > 0 && (!started || paused)) { toastT -= dt; if (toastT <= 0) ui.toast.hidden = true; }
      if (!paused && started && !over && !picking) update(dt);
      else if (state.auraT > 0) { state.auraT -= dt; if (state.auraT <= 0) ui.aura.hidden = true; }
      const sx = shake && !reduce ? ((Math.random() * 2 - 1) * shake) | 0 : 0;
      const sy = shake && !reduce ? ((Math.random() * 2 - 1) * shake) | 0 : 0;
      g.setTransform(1, 0, 0, 1, sx, sy);
      g.imageSmoothingEnabled = false;
      if (started) drawWorld();
      else {
        g.fillStyle = "#0b1224"; g.fillRect(0, 0, viewW, viewH);
        const spr = sprite.paint("shred", now, 1);
        blitSprite(g, spr, (viewW / 2 - 30) | 0, (viewH / 2 - 20) | 0, false);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      paintHud();
    }

    function onKey(e, down) {
      const k = e.key.toLowerCase();
      if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k) || k === " ") e.preventDefault();
      if (down) keys.add(k); else keys.delete(k);
      if (!down) return;
      if (k === "m") { audio.unlock(); audio.toggle(); }
      if (down) feedSecret(k);
      if ((k === "p" || k === "escape") && started && !over && !picking) {
        e.preventDefault(); e.stopPropagation();
        userPaused = !userPaused; paused = userPaused; ui.pause.hidden = !userPaused;
        if (userPaused) audio.suspend(); else audio.resume();
      }
      if (k === " " && started && !paused) dash();
      if (k === "e" && started && !paused) pianoDrop();
    }
    const kd = (e) => onKey(e, true);
    const ku = (e) => onKey(e, false);
    function canvasPoint(e) {
      const r = cv.getBoundingClientRect();
      mouse.x = camX + (e.clientX - r.left) / scale;
      mouse.y = camY + (e.clientY - r.top) / scale - SKY;
      mouse.used = true;
    }

    const stickEl = body.querySelector("[data-stick]");
    const knob = body.querySelector("[data-knob]");
    function setStick(e) {
      const r = stickEl.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / 40, dy = (e.clientY - cy) / 40;
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      stick.x = dx; stick.y = dy; stick.on = true;
      knob.style.transform = "translate(" + dx * 28 + "px," + dy * 28 + "px)";
    }
    function clearStick() { stick.x = 0; stick.y = 0; stick.on = false; knob.style.transform = ""; }

    body.querySelector("[data-start]").addEventListener("click", () => { audio.unlock(); resetRun(); });
    body.querySelector("[data-resume]").addEventListener("click", () => { userPaused = false; paused = false; ui.pause.hidden = true; audio.resume(); });
    body.querySelector("[data-retry]").addEventListener("click", () => { audio.unlock(); resetRun(); });
    ui.mute.addEventListener("click", () => { audio.unlock(); audio.toggle(); });
    body.querySelector("[data-dash]").addEventListener("pointerdown", (e) => { e.preventDefault(); audio.unlock(); dash(); });
    body.querySelector("[data-piano-btn]").addEventListener("pointerdown", (e) => { e.preventDefault(); audio.unlock(); pianoDrop(); });
    stickEl.addEventListener("pointerdown", (e) => { e.preventDefault(); stickEl.setPointerCapture(e.pointerId); setStick(e); audio.unlock(); });
    stickEl.addEventListener("pointermove", (e) => { if (stick.on) setStick(e); });
    stickEl.addEventListener("pointerup", clearStick);
    stickEl.addEventListener("pointercancel", clearStick);
    cv.addEventListener("pointermove", canvasPoint);
    cv.addEventListener("pointerdown", (e) => { canvasPoint(e); audio.unlock(); if (!phone && started && !paused) pianoDrop(); });
    root.addEventListener("keydown", kd);
    addEventListener("keyup", ku);
    const secretKey = (e) => { if (!root.contains(document.activeElement) && document.activeElement !== root) feedSecret(String(e.key || "").toLowerCase()); };
    addEventListener("keydown", secretKey);
    const onPal = () => sprite.rebuild();
    const palObs = new MutationObserver(onPal);
    palObs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-palette"] });
    addEventListener("mini:config", onPal);
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    const vis = () => { if (document.hidden) { paused = true; audio.suspend(); } };
    document.addEventListener("visibilitychange", vis);
    fit();
    raf = requestAnimationFrame(frame);
    root.focus({ preventScroll: true });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      if (pianoTimer) clearTimeout(pianoTimer);
      root.removeEventListener("keydown", kd);
      removeEventListener("keyup", ku);
      removeEventListener("keydown", secretKey);
      removeEventListener("mini:config", onPal);
      document.removeEventListener("visibilitychange", vis);
      palObs.disconnect();
      ro.disconnect();
      audio.close();
      body.innerHTML = "";
    };
  }

  if (window.Achievements) {
    Achievements.register({ id: "piano-mover", name: "Piano Mover", hint: "Crush 5 foes with one falling piano." });
    Achievements.register({ id: "rush-hour", name: "Rush Hour Survivor", hint: "Live through the Wave 4 rebalance." });
    Achievements.register({ id: "king-6ix", name: "King of the 6ix", hint: "Beat Wave 5 in 6ix Jam." });
    Achievements.register({ id: "crate-digger", name: "Crate Digger", hint: "Find a collectible vinyl in 6ix Jam." });
  }

  window.SixJam = { mount };
})();
