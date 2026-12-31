/* beatmaker.js — a 16-step drum machine for the studio and AliOS.
   Kick, snare, hat, clap and a bass lane, scheduled on the audio clock.
   Inline on the Studio page, in AliOS Beats, or from the terminal (`beats`, `play beats`).
   Part of alinategh.com. Plain browser JavaScript, no build step. */
(() => {
  "use strict";

  const STORE = "an.beats";
  const STEPS = 16;
  const LANES = [
    { id: "kick", name: "Kick" },
    { id: "snare", name: "Snare" },
    { id: "hat", name: "Hat" },
    { id: "clap", name: "Clap" },
    { id: "bass", name: "Bass" },
  ];
  const KEYS = [
    { id: "C", midi: 36 },
    { id: "D", midi: 38 },
    { id: "E", midi: 40 },
    { id: "F", midi: 41 },
    { id: "G", midi: 43 },
    { id: "A", midi: 45 },
    { id: "free", midi: 36 },
  ];
  const MAJOR = [0, 2, 4, 5, 7, 9, 11];
  const NOTE_NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
  const PRESETS = {
    hall: {
      name: "Hall",
      bpm: 92,
      swing: 0.14,
      key: "C",
      kick:  "1000001010000000",
      snare: "0000100000001000",
      hat:   "1010101010111010",
      clap:  "0000100000001001",
      bass:  [36, 0, 0, 0, 0, 0, 36, 0, 43, 0, 0, 0, 0, 0, 41, 0],
    },
    drive: {
      name: "Night drive",
      bpm: 118,
      swing: 0,
      key: "A",
      kick:  "1000100010001000",
      snare: "0000000000000000",
      hat:   "0010001000100010",
      clap:  "0000100000001000",
      bass:  [45, 0, 45, 0, 45, 0, 48, 0, 45, 0, 45, 0, 43, 0, 40, 0],
    },
    pocket: {
      name: "Pocket",
      bpm: 86,
      swing: 0.28,
      key: "G",
      kick:  "1000000000100000",
      snare: "0000100000001000",
      hat:   "1011101010111010",
      clap:  "0000000000001000",
      bass:  [43, 0, 0, 43, 0, 0, 41, 0, 43, 0, 0, 0, 38, 0, 41, 0],
    },
  };

  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const views = new Set();
  const pages = new WeakMap();
  let openedFromShare = false;
  let selectedBass = 0;
  let lastBassNote = 36;
  let pressTimer = 0;
  let pressHeld = false;

  let pattern = loadInitial();
  let playing = false;
  let ac = null;
  let master = null;
  let noiseBuf = null;
  let schedTimer = 0;
  let raf = 0;
  let nextStep = 0;
  let nextTime = 0;
  let visualStep = -1;
  const noteQueue = [];
  const live = [];
  let scheduled = 0;
  let followScore = false;
  let followBpm = 0;
  let pendingFollow = null;
  let pendingRelease = 0;
  const stepLog = [];
  const hitQueue = [];
  let overlay = null;
  let lastFocus = null;
  let saveTimer = 0;
  let inlineMounted = false;
  let revealTimer = 0;

  function clone(p) {
    return {
      bpm: p.bpm,
      swing: p.swing,
      key: p.key,
      mode: p.mode === "custom" ? "custom" : "triad",
      mute: { kick: !!p.mute.kick, snare: !!p.mute.snare, hat: !!p.mute.hat, clap: !!p.mute.clap, bass: !!p.mute.bass },
      kick: p.kick.slice(),
      snare: p.snare.slice(),
      hat: p.hat.slice(),
      clap: p.clap.slice(),
      bass: p.bass.slice(),
    };
  }
  function bits(str) {
    return Array.from({ length: STEPS }, (_, i) => (str[i] === "1" ? 1 : 0));
  }
  function fromPreset(id) {
    const src = PRESETS[id] || PRESETS.hall;
    return sanitize({
      bpm: src.bpm,
      swing: src.swing,
      key: src.key,
      mode: "triad",
      mute: {},
      kick: bits(src.kick),
      snare: bits(src.snare),
      hat: bits(src.hat),
      clap: bits(src.clap),
      bass: src.bass.slice(),
    });
  }
  function emptyMute() {
    return { kick: false, snare: false, hat: false, clap: false, bass: false };
  }
  function clamp(n, a, b) {
    n = Number(n);
    if (!Number.isFinite(n)) return a;
    return Math.min(b, Math.max(a, n));
  }
  function asSteps(v, bass) {
    const out = Array(STEPS).fill(0);
    if (!Array.isArray(v) && typeof v !== "string") return out;
    for (let i = 0; i < STEPS; i++) {
      const n = Array.isArray(v) ? v[i] : v[i] === "1" ? 1 : 0;
      if (bass) {
        const m = Math.round(Number(n) || 0);
        out[i] = m >= 28 && m <= 55 ? m : 0;
      } else out[i] = n ? 1 : 0;
    }
    return out;
  }
  function sanitize(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const mute = src.mute && typeof src.mute === "object" ? src.mute : {};
    const key = KEYS.some((k) => k.id === src.key) ? src.key : "C";
    return {
      bpm: Math.round(clamp(src.bpm == null ? 92 : src.bpm, 60, 180)),
      swing: Math.round(clamp(src.swing == null ? 0.14 : src.swing, 0, 0.6) * 100) / 100,
      key,
      mode: src.mode === "custom" || key === "free" ? "custom" : "triad",
      mute: {
        kick: !!mute.kick,
        snare: !!mute.snare,
        hat: !!mute.hat,
        clap: !!mute.clap,
        bass: !!mute.bass,
      },
      kick: asSteps(src.kick, false),
      snare: asSteps(src.snare, false),
      hat: asSteps(src.hat, false),
      clap: asSteps(src.clap, false),
      bass: asSteps(src.bass, true),
    };
  }
  function keyMidi(id) {
    return (KEYS.find((k) => k.id === id) || KEYS[0]).midi;
  }
  function noteLabel(m) {
    if (!m) return "";
    return NOTE_NAMES[m % 12];
  }
  function scaleLabel() {
    if (pattern.key === "free") return "Free · all 12 notes";
    return pattern.key + " major";
  }
  function allowedNotes() {
    const out = [];
    if (pattern.key === "free") {
      for (let m = 28; m <= 55; m++) out.push(m);
      return out;
    }
    const rootPc = keyMidi(pattern.key) % 12;
    for (let m = 28; m <= 55; m++) {
      const rel = (m - rootPc + 120) % 12;
      if (pattern.mode === "custom") {
        if (MAJOR.includes(rel)) out.push(m);
      } else if (rel === 0 || rel === 7) out.push(m);
    }
    return out;
  }
  function snapNote(m) {
    if (!m) return 0;
    const allowed = allowedNotes();
    let best = allowed[0] || 36;
    let dist = 99;
    allowed.forEach((n) => {
      const d = Math.abs(n - m);
      if (d < dist || (d === dist && n < best)) {
        dist = d;
        best = n;
      }
    });
    return best;
  }
  function snapBass() {
    pattern.bass = pattern.bass.map((m) => (m ? snapNote(m) : 0));
    lastBassNote = snapNote(lastBassNote) || keyMidi(pattern.key);
  }
  function pickerNotes() {
    if (pattern.key === "free") {
      const base = 36;
      return Array.from({ length: 12 }, (_, i) => base + i);
    }
    const root = keyMidi(pattern.key);
    if (pattern.mode === "custom") return MAJOR.map((i) => root + i).concat([root + 12]);
    return [root, root + 7, Math.min(55, root + 12)];
  }

  function b64urlFromBytes(bytes) {
    let s = "";
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  function bytesFromB64url(text) {
    const raw = String(text || "").replace(/-/g, "+").replace(/_/g, "/");
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw) || raw.length > 80) return null;
    try {
      const bin = atob(raw + "===".slice((raw.length + 3) % 4));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch {
      return null;
    }
  }
  function pack16(arr) {
    let n = 0;
    for (let i = 0; i < STEPS; i++) if (arr[i]) n |= 1 << i;
    return n;
  }
  function unpack16(n) {
    return Array.from({ length: STEPS }, (_, i) => (n & (1 << i) ? 1 : 0));
  }
  function encode(p) {
    const s = sanitize(p);
    const bytes = new Uint8Array(30);
    bytes[0] = 2;
    bytes[1] = s.bpm;
    bytes[2] = Math.round(s.swing * 100);
    bytes[3] = (s.mute.kick ? 1 : 0) | (s.mute.snare ? 2 : 0) | (s.mute.hat ? 4 : 0) | (s.mute.clap ? 8 : 0) | (s.mute.bass ? 16 : 0);
    const keyIx = Math.max(0, KEYS.findIndex((k) => k.id === s.key));
    bytes[4] = keyIx;
    const k = pack16(s.kick), n = pack16(s.snare), h = pack16(s.hat), c = pack16(s.clap);
    bytes[5] = k & 255; bytes[6] = k >> 8;
    bytes[7] = n & 255; bytes[8] = n >> 8;
    bytes[9] = h & 255; bytes[10] = h >> 8;
    bytes[11] = c & 255; bytes[12] = c >> 8;
    for (let i = 0; i < STEPS; i++) bytes[13 + i] = s.bass[i] || 0;
    bytes[29] = s.mode === "custom" ? 1 : 0;
    return b64urlFromBytes(bytes);
  }
  function decode(text) {
    const bytes = bytesFromB64url(text);
    if (!bytes) return null;
    const v2 = bytes[0] === 2 && bytes.length === 30;
    const v1 = bytes[0] === 1 && bytes.length === 28;
    if (!v1 && !v2) return null;
    if (bytes[1] < 60 || bytes[1] > 180) return null;
    if (bytes[2] > 60) return null;
    if (v1 && bytes[4] >= 6) return null;
    if (v2 && bytes[4] >= KEYS.length) return null;
    if (v2 && bytes[29] > 1) return null;
    const bass = [];
    for (let i = 0; i < STEPS; i++) {
      const m = bytes[13 + i];
      if (m !== 0 && (m < 28 || m > 55)) return null;
      bass.push(m);
    }
    return sanitize({
      bpm: bytes[1],
      swing: bytes[2] / 100,
      key: KEYS[bytes[4]].id,
      mode: v2 && bytes[29] === 1 ? "custom" : "triad",
      mute: {
        kick: !!(bytes[3] & 1),
        snare: !!(bytes[3] & 2),
        hat: !!(bytes[3] & 4),
        clap: !!(bytes[3] & 8),
        bass: !!(bytes[3] & 16),
      },
      kick: unpack16(bytes[5] | (bytes[6] << 8)),
      snare: unpack16(bytes[7] | (bytes[8] << 8)),
      hat: unpack16(bytes[9] | (bytes[10] << 8)),
      clap: unpack16(bytes[11] | (bytes[12] << 8)),
      bass,
    });
  }

  function readStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) || "null");
      return raw ? sanitize(raw) : null;
    } catch {
      return null;
    }
  }
  function persist() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(STORE, JSON.stringify(pattern)); } catch {}
    }, 80);
  }
  function shareParam() {
    try { return new URLSearchParams(location.search).get("beat"); } catch { return null; }
  }
  function loadInitial() {
    const shared = decode(shareParam() || "");
    if (shared) {
      openedFromShare = true;
      return shared;
    }
    return readStore() || fromPreset("hall");
  }

  function ensureAudio() {
    const shared = window.SiteAudio && typeof SiteAudio.context === "function"
      ? SiteAudio.context()
      : null;
    if (shared) ac = shared;
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ac = new Ctx();
    }
    if (!master || master.context !== ac) {
      master = ac.createGain();
      master.gain.value = 0.72;
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.16;
      master.connect(comp);
      comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  function unlock() {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const buf = ctx.createBuffer(1, 1, ctx.sampleRate);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {}
  }
  function track(node, stopAt) {
    live.push(node);
    scheduled += 1;
    try { node.stop(stopAt); } catch {}
    node.onended = () => {
      const i = live.indexOf(node);
      if (i >= 0) live.splice(i, 1);
    };
  }
  function noise(t0, dur) {
    const src = ac.createBufferSource();
    src.buffer = noiseBuf;
    src.start(t0);
    track(src, t0 + dur + 0.02);
    return src;
  }
  function envGain(t0, peak, attack, hold, rel) {
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.setValueAtTime(peak, t0 + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + rel);
    g.connect(master);
    return g;
  }

  function playKick(t) {
    const o = ac.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(148, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.09);
    const g = envGain(t, 0.95, 0.004, 0.04, 0.28);
    o.connect(g);
    o.start(t);
    track(o, t + 0.36);
    const click = noise(t, 0.02);
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1800;
    const cg = envGain(t, 0.18, 0.001, 0.004, 0.02);
    click.connect(hp);
    hp.connect(cg);
  }
  function playSnare(t) {
    const o = ac.createOscillator();
    o.type = "triangle";
    o.frequency.setValueAtTime(186, t);
    o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
    const og = envGain(t, 0.38, 0.003, 0.02, 0.09);
    o.connect(og);
    o.start(t);
    track(o, t + 0.14);
    const n = noise(t, 0.16);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1800;
    bp.Q.value = 0.9;
    const ng = envGain(t, 0.42, 0.002, 0.03, 0.12);
    n.connect(bp);
    bp.connect(ng);
  }
  function playHat(t) {
    const n = noise(t, 0.05);
    const hp = ac.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7800;
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 10500;
    bp.Q.value = 0.7;
    const g = envGain(t, 0.16, 0.001, 0.008, 0.035);
    n.connect(hp);
    hp.connect(bp);
    bp.connect(g);
  }
  function playClap(t) {
    [0, 0.012, 0.023].forEach((off, i) => {
      const n = noise(t + off, 0.03);
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 1200;
      bp.Q.value = 0.8;
      const g = envGain(t + off, i === 2 ? 0.28 : 0.22, 0.001, 0.006, 0.03);
      n.connect(bp);
      bp.connect(g);
    });
    const tail = noise(t + 0.03, 0.14);
    const bp = ac.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1100;
    const g = envGain(t + 0.03, 0.18, 0.004, 0.02, 0.12);
    tail.connect(bp);
    bp.connect(g);
  }
  function playBass(t, midi) {
    const f = 440 * Math.pow(2, (midi - 69) / 12);
    const end = t + 0.28;
    const o1 = ac.createOscillator();
    o1.type = "triangle";
    o1.frequency.value = f;
    const o2 = ac.createOscillator();
    o2.type = "sine";
    o2.frequency.value = f * 2;
    const mix = ac.createGain();
    mix.gain.value = 0.22;
    const lp = ac.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(Math.min(2400, f * 8), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(180, f * 2.2), end);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.42, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    o1.connect(lp);
    o2.connect(mix);
    mix.connect(lp);
    lp.connect(g);
    g.connect(master);
    o1.start(t);
    o2.start(t);
    track(o1, end + 0.02);
    track(o2, end + 0.02);
  }

  function scoreLeading() {
    return !!(followScore || pendingFollow);
  }
  function activeBpm() {
    if (pendingFollow) return pendingFollow.bpm;
    return followScore && followBpm ? followBpm : pattern.bpm;
  }
  function stepDur() {
    return 60 / activeBpm() / 4;
  }
  function stepTime(step, base) {
    const dur = stepDur();
    const swung = step % 2 === 1 ? pattern.swing * dur : 0;
    return base + swung;
  }
  function queueHit(time, amt) {
    hitQueue.push({ time, amt });
  }
  function scheduleStep(step, time) {
    const t = stepTime(step, time);
    if (!pattern.mute.kick && pattern.kick[step]) {
      playKick(t);
      queueHit(t, 0.62);
    }
    if (!pattern.mute.snare && pattern.snare[step]) {
      playSnare(t);
      queueHit(t, 0.22);
    }
    if (!pattern.mute.hat && pattern.hat[step]) {
      playHat(t);
      queueHit(t, 0.11);
    }
    if (!pattern.mute.clap && pattern.clap[step]) {
      playClap(t);
      queueHit(t, 0.2);
    }
    if (!pattern.mute.bass && pattern.bass[step]) {
      playBass(t, pattern.bass[step]);
      queueHit(t, 0.48);
    }
    noteQueue.push({ step, time: t });
    stepLog.push({ step, time: t, grid: time, bpm: activeBpm() });
    if (stepLog.length > 800) stepLog.splice(0, 240);
  }
  function applyPendingTempo() {
    if (pendingFollow && nextTime + 1e-4 >= pendingFollow.at) {
      followScore = true;
      followBpm = pendingFollow.bpm;
      if (window.SiteClock) SiteClock.rebase(pendingFollow.at, followBpm);
      pendingFollow = null;
      pendingRelease = 0;
      paintAll();
      dispatchEvent(new Event("beats:transport"));
    }
    if (pendingRelease && nextTime + 1e-4 >= pendingRelease) {
      followScore = false;
      followBpm = 0;
      if (window.SiteClock) SiteClock.rebase(pendingRelease, pattern.bpm);
      pendingRelease = 0;
      paintAll();
      dispatchEvent(new Event("beats:transport"));
    }
  }
  function scheduler() {
    if (!playing || !ac) return;
    const horizon = ac.currentTime + 0.12;
    while (nextTime < horizon) {
      applyPendingTempo();
      scheduleStep(nextStep, nextTime);
      nextTime += stepDur();
      nextStep = (nextStep + 1) % STEPS;
    }
  }
  function flushHits(now) {
    if (!(window.SiteAudio && SiteAudio.pulse)) {
      hitQueue.length = 0;
      return;
    }
    while (hitQueue.length && hitQueue[0].time <= now + 0.012) {
      SiteAudio.pulse(hitQueue.shift().amt);
    }
  }
  function draw() {
    if (!playing || !ac) return;
    const now = ac.currentTime;
    while (noteQueue.length && noteQueue[0].time <= now + 0.01) {
      visualStep = noteQueue.shift().step;
    }
    flushHits(now);
    paintPlayhead();
    raf = requestAnimationFrame(draw);
  }
  function nextBarTime() {
    if (!ac) ensureAudio();
    if (!playing || !ac) return (ac ? ac.currentTime : 0) + 0.06;
    const lead = ac.currentTime + 0.14;
    let t = nextTime;
    let s = nextStep;
    let guard = 0;
    while ((s !== 0 || t < lead) && guard < 64) {
      t += stepDur();
      s = (s + 1) % STEPS;
      guard += 1;
      if (s === 0 && t >= lead) break;
    }
    return t;
  }
  function followScoreAt(at, bpm) {
    const next = Math.max(1, Math.round(+bpm || pattern.bpm));
    if (!playing) {
      followScore = true;
      followBpm = next;
      return;
    }
    pendingFollow = { at, bpm: next };
    pendingRelease = 0;
  }
  function releaseScore() {
    if (!playing) {
      followScore = false;
      followBpm = 0;
      pendingFollow = null;
      pendingRelease = 0;
      return;
    }
    pendingFollow = null;
    pendingRelease = nextBarTime();
    paintAll();
    dispatchEvent(new Event("beats:transport"));
  }
  function hush() {
    live.splice(0).forEach((n) => {
      try { n.stop(); } catch {}
    });
  }
  function start() {
    if (playing) return;
    if (!ensureAudio()) return;
    unlock();
    playing = true;
    nextStep = 0;
    visualStep = -1;
    noteQueue.length = 0;
    hitQueue.length = 0;
    stepLog.length = 0;
    pendingFollow = null;
    pendingRelease = 0;
    const scoreOn = window.StudioScore && StudioScore.playing();
    if (scoreOn) {
      followScore = true;
      followBpm = StudioScore.tempo();
      nextTime = StudioScore.nextBarTime();
      if (window.SiteClock) SiteClock.rebase(nextTime, followBpm);
    } else {
      followScore = false;
      followBpm = 0;
      nextTime = ac.currentTime + 0.06;
      if (window.SiteClock) SiteClock.start(nextTime, pattern.bpm);
    }
    scheduler();
    if (schedTimer) clearInterval(schedTimer);
    schedTimer = setInterval(scheduler, 25);
    raf = requestAnimationFrame(draw);
    if (window.Achievements) Achievements.unlock("beats-play");
    paintAll();
    dispatchEvent(new Event("beats:transport"));
  }
  function stop() {
    playing = false;
    clearInterval(schedTimer);
    schedTimer = 0;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    noteQueue.length = 0;
    hitQueue.length = 0;
    visualStep = -1;
    followScore = false;
    followBpm = 0;
    pendingFollow = null;
    pendingRelease = 0;
    hush();
    if (window.SiteClock) SiteClock.stopIfIdle();
    paintAll();
    dispatchEvent(new Event("beats:transport"));
  }
  function togglePlay() {
    if (playing) stop();
    else start();
  }

  function apply(next, opts) {
    pattern = sanitize(next);
    persist();
    if (!(opts && opts.silent)) paintAll();
  }
  function setStep(lane, i, on) {
    if (lane === "bass") {
      selectedBass = i;
      if (!on) pattern.bass[i] = 0;
      else if (pattern.mode === "custom" || pattern.key === "free") {
        pattern.bass[i] = pattern.bass[i] ? 0 : (lastBassNote || snapNote(keyMidi(pattern.key)));
        if (pattern.bass[i]) lastBassNote = pattern.bass[i];
      } else {
        const root = keyMidi(pattern.key);
        const cur = pattern.bass[i];
        if (!cur) pattern.bass[i] = root;
        else if (cur === root) pattern.bass[i] = root + 7 > 55 ? root : root + 7;
        else if (cur === root + 7) pattern.bass[i] = Math.min(55, root + 12);
        else pattern.bass[i] = 0;
        if (pattern.bass[i]) lastBassNote = pattern.bass[i];
      }
    } else pattern[lane][i] = on ? 1 : 0;
    persist();
    paintAll();
  }
  function cycleBass(i) {
    setStep("bass", i, true);
  }
  function setBassNote(step, midi) {
    selectedBass = step;
    pattern.bass[step] = snapNote(midi);
    if (pattern.bass[step]) lastBassNote = pattern.bass[step];
    persist();
    paintAll();
  }
  function openBassPicker(step) {
    selectedBass = step;
    if (!pattern.bass[step]) {
      pattern.bass[step] = lastBassNote || snapNote(keyMidi(pattern.key));
      persist();
    }
    paintAll();
  }

  function compact(root) {
    return root.clientWidth > 0 && root.clientWidth < 680;
  }
  function pageOf(root) {
    return pages.get(root) || 0;
  }

  function html() {
    return (
      '<div class="bm" data-bm>' +
        '<div class="bm-head">' +
          '<div><p class="bm-kicker">16-step sequencer</p><h2 class="bm-title">Beats</h2></div>' +
          '<p class="bm-status" data-status aria-live="polite">Press Play. The default groove is already loaded.</p>' +
        "</div>" +
        '<div class="bm-transport" role="toolbar" aria-label="Beat maker transport">' +
          '<div class="bm-transport-tools">' +
            '<button type="button" class="bm-btn bm-play" data-act="play" aria-pressed="false">Play</button>' +
            '<label class="bm-field">BPM <input data-bpm type="range" min="60" max="180" step="1" /><output data-bpm-out></output></label>' +
            '<span class="bm-follow" data-follow hidden>score tempo</span>' +
            '<label class="bm-field">Swing <input data-swing type="range" min="0" max="60" step="1" /><output data-swing-out></output></label>' +
            '<label class="bm-field">Key <select data-key>' +
              KEYS.map((k) => '<option value="' + k.id + '">' + (k.id === "free" ? "Free" : k.id) + "</option>").join("") +
            "</select></label>" +
            '<div class="bm-modes" role="group" aria-label="Bass note mode">' +
              '<button type="button" class="bm-btn" data-mode="triad" aria-pressed="true">Triad</button>' +
              '<button type="button" class="bm-btn" data-mode="custom" aria-pressed="false">Custom</button>' +
            "</div>" +
            '<label class="bm-field">Preset <select data-preset><option value="">Custom</option>' +
              Object.keys(PRESETS).map((id) => '<option value="' + id + '">' + PRESETS[id].name + "</option>").join("") +
            "</select></label>" +
          "</div>" +
          '<div class="bm-transport-actions">' +
            '<button type="button" class="bm-btn" data-act="clear">Clear</button>' +
            '<button type="button" class="bm-btn" data-act="share">Share</button>' +
          "</div>" +
        "</div>" +
        '<p class="bm-scale" data-scale></p>' +
        '<div class="bm-pager" data-pager hidden>' +
          '<button type="button" class="bm-btn" data-act="page" data-page="0">Steps 1–8</button>' +
          '<button type="button" class="bm-btn" data-act="page" data-page="1">Steps 9–16</button>' +
        "</div>" +
        '<div class="bm-grid" data-grid role="grid" aria-label="16-step pattern"></div>' +
        '<div class="bm-picker" data-picker hidden></div>' +
        '<p class="bm-hint" data-hint></p>' +
      "</div>"
    );
  }

  function sameGroove(a, b) {
    if (a.bpm !== b.bpm || a.swing !== b.swing || a.key !== b.key || a.mode !== b.mode) return false;
    return ["kick", "snare", "hat", "clap"].every((lane) => a[lane].every((n, i) => !!n === !!b[lane][i])) &&
      a.bass.every((n, i) => n === b.bass[i]);
  }
  function currentPreset() {
    return Object.keys(PRESETS).find((id) => sameGroove(pattern, fromPreset(id))) || "";
  }
  function groupCells(count, start, render) {
    const groups = [];
    for (let g = 0; g < count; g += 4) {
      const cells = [];
      for (let i = 0; i < 4; i++) cells.push(render(start + g + i));
      groups.push('<div class="bm-group">' + cells.join("") + "</div>");
    }
    return groups.join("");
  }
  function gridHTML(root) {
    const small = compact(root);
    const page = small ? pageOf(root) : 0;
    const start = small ? page * 8 : 0;
    const count = small ? 8 : 16;
    const nums = groupCells(count, start, (step) =>
      '<span class="bm-num' + (step % 4 === 0 ? " is-bar" : "") + '">' + (step + 1) + "</span>",
    );
    let rows = '<div class="bm-row bm-nums"><span class="bm-lane-lab"></span><span class="bm-mute-sp"></span><div class="bm-pads">' + nums + "</div></div>";
    LANES.forEach((lane) => {
      const pads = groupCells(count, start, (step) => {
        const on = lane.id === "bass" ? !!pattern.bass[step] : !!pattern[lane.id][step];
        const label = lane.id === "bass" && on ? noteLabel(pattern.bass[step]) : "";
        const sel = lane.id === "bass" && step === selectedBass ? " is-sel" : "";
        return (
          '<button type="button" class="bm-pad' + (on ? " is-on" : "") + (step % 4 === 0 ? " is-bar" : "") + sel +
          '" role="gridcell" data-lane="' + lane.id + '" data-step="' + step +
          '" aria-pressed="' + (on ? "true" : "false") +
          '" aria-label="' + lane.name + " step " + (step + 1) + (label ? ", " + label : "") + '">' +
          (label || "") + "</button>"
        );
      });
      rows +=
        '<div class="bm-row' + (pattern.mute[lane.id] ? " is-muted" : "") + '" data-lane-row="' + lane.id + '">' +
          '<span class="bm-lane-lab">' + lane.name + "</span>" +
          '<button type="button" class="bm-mute" data-mute="' + lane.id + '" aria-pressed="' + (pattern.mute[lane.id] ? "true" : "false") +
          '" aria-label="Mute ' + lane.name + '">M</button>' +
          '<div class="bm-pads">' + pads + "</div>" +
        "</div>";
    });
    return rows;
  }

  function bind(root) {
    root.querySelector("[data-act=play]").addEventListener("click", () => { unlock(); togglePlay(); });
    root.querySelector("[data-act=clear]").addEventListener("click", () => {
      const next = sanitize({ bpm: pattern.bpm, swing: pattern.swing, key: pattern.key, mode: pattern.mode, mute: emptyMute() });
      apply(next);
      status(root, "Pattern cleared.");
    });
    root.querySelector("[data-act=share]").addEventListener("click", () => share(root));
    root.querySelector("[data-bpm]").addEventListener("input", (e) => {
      if (scoreLeading()) {
        paintControls(root);
        return;
      }
      pattern.bpm = Math.round(clamp(e.target.value, 60, 180));
      persist();
      if (playing && window.SiteClock) SiteClock.rebase(ac.currentTime, pattern.bpm);
      paintControls(root);
    });
    root.querySelector("[data-swing]").addEventListener("input", (e) => {
      pattern.swing = Math.round(clamp(e.target.value, 0, 60)) / 100;
      persist();
      paintControls(root);
    });
    root.querySelector("[data-key]").addEventListener("change", (e) => {
      const next = KEYS.some((k) => k.id === e.target.value) ? e.target.value : "C";
      const prev = pattern.key;
      if (prev !== "free" && next !== "free") {
        const delta = keyMidi(next) - keyMidi(prev);
        pattern.bass = pattern.bass.map((m) => {
          if (!m) return 0;
          const n = m + delta;
          return n >= 28 && n <= 55 ? n : m;
        });
        lastBassNote = Math.min(55, Math.max(28, lastBassNote + delta));
      }
      pattern.key = next;
      if (next === "free") pattern.mode = "custom";
      snapBass();
      persist();
      paintAll();
    });
    root.querySelector(".bm-modes").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn || pattern.key === "free") return;
      pattern.mode = btn.dataset.mode === "custom" ? "custom" : "triad";
      snapBass();
      persist();
      paintAll();
    });
    root.querySelector("[data-picker]").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-note]");
      if (!btn) return;
      setBassNote(selectedBass, +btn.dataset.note);
    });
    root.querySelector("[data-preset]").addEventListener("change", (e) => {
      const id = e.target.value;
      if (!PRESETS[id]) return;
      apply(fromPreset(id));
      status(root, PRESETS[id].name + " loaded.");
    });
    root.querySelector("[data-pager]").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-page]");
      if (!btn) return;
      pages.set(root, btn.dataset.page === "1" ? 1 : 0);
      paintGrid(root);
    });
    root.querySelector("[data-grid]").addEventListener("click", (e) => {
      const mute = e.target.closest("[data-mute]");
      if (mute) {
        const id = mute.dataset.mute;
        pattern.mute[id] = !pattern.mute[id];
        persist();
        paintAll();
        return;
      }
      const pad = e.target.closest(".bm-pad");
      if (!pad) return;
      if (pressHeld) {
        pressHeld = false;
        return;
      }
      const lane = pad.dataset.lane;
      const step = +pad.dataset.step;
      if (lane === "bass") cycleBass(step);
      else setStep(lane, step, !pattern[lane][step]);
    });
    root.querySelector("[data-grid]").addEventListener("contextmenu", (e) => {
      const pad = e.target.closest('.bm-pad[data-lane="bass"]');
      if (!pad) return;
      e.preventDefault();
      openBassPicker(+pad.dataset.step);
    });
    root.querySelector("[data-grid]").addEventListener("pointerdown", (e) => {
      const pad = e.target.closest('.bm-pad[data-lane="bass"]');
      if (!pad) return;
      pressHeld = false;
      clearTimeout(pressTimer);
      const step = +pad.dataset.step;
      pressTimer = setTimeout(() => {
        pressHeld = true;
        openBassPicker(step);
      }, 420);
    });
    root.querySelector("[data-grid]").addEventListener("pointerup", () => clearTimeout(pressTimer));
    root.querySelector("[data-grid]").addEventListener("pointercancel", () => clearTimeout(pressTimer));
    root.querySelector("[data-grid]").addEventListener("pointerleave", () => clearTimeout(pressTimer));
    root.addEventListener("keydown", (e) => {
      if (e.key === " " && !e.target.closest("input, select, textarea")) {
        e.preventDefault();
        unlock();
        togglePlay();
      }
    });
    root.addEventListener("pointerdown", unlock, { once: false });
    if (typeof ResizeObserver === "function") {
      const ro = new ResizeObserver(() => paintGrid(root));
      ro.observe(root);
      root._bmRo = ro;
    }
  }

  function status(root, text) {
    const el = root.querySelector("[data-status]");
    if (el) el.textContent = text;
  }
  function paintControls(root) {
    const play = root.querySelector("[data-act=play]");
    if (play) {
      play.textContent = playing ? "Stop" : "Play";
      play.setAttribute("aria-pressed", playing ? "true" : "false");
    }
    const bpm = root.querySelector("[data-bpm]");
    const bpmOut = root.querySelector("[data-bpm-out]");
    const shownBpm = activeBpm();
    if (bpm) {
      bpm.value = String(Math.min(180, Math.max(60, shownBpm)));
      bpm.disabled = scoreLeading();
    }
    if (bpmOut) bpmOut.textContent = String(shownBpm);
    const follow = root.querySelector("[data-follow]");
    if (follow) follow.hidden = !scoreLeading();
    const swing = root.querySelector("[data-swing]");
    const swingOut = root.querySelector("[data-swing-out]");
    if (swing) swing.value = String(Math.round(pattern.swing * 100));
    if (swingOut) swingOut.textContent = Math.round(pattern.swing * 100) + "%";
    const key = root.querySelector("[data-key]");
    if (key) key.value = pattern.key;
    root.querySelectorAll("[data-mode]").forEach((btn) => {
      const on = pattern.key !== "free" && btn.dataset.mode === pattern.mode;
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.disabled = pattern.key === "free";
    });
    const scale = root.querySelector("[data-scale]");
    if (scale) scale.textContent = scaleLabel();
    const picker = root.querySelector("[data-picker]");
    if (picker) {
      const show = pattern.mode === "custom" || pattern.key === "free";
      picker.hidden = !show;
      if (show) {
        const current = pattern.bass[selectedBass] || 0;
        picker.innerHTML =
          '<p class="bm-picker-lab">Bass step ' + (selectedBass + 1) + " · " + scaleLabel() + "</p>" +
          '<div class="bm-notes" role="group" aria-label="Notes for the selected bass step">' +
          pickerNotes().map((m) =>
            '<button type="button" class="bm-note' + (m === current ? " is-on" : "") + '" data-note="' + m +
            '" aria-pressed="' + (m === current ? "true" : "false") + '">' + noteLabel(m) + "</button>",
          ).join("") +
          "</div>";
      }
    }
    const hint = root.querySelector("[data-hint]");
    if (hint) {
      hint.innerHTML = pattern.mode === "custom" || pattern.key === "free"
        ? "Tap a bass pad to turn it on or off. Pick a note from the strip, or long-press a pad.<span class=\"bm-hint-keys\"> Space plays or stops while this panel is focused.</span>"
        : "Tap a pad to turn the step on. Bass pads cycle root, fifth, octave, then off.<span class=\"bm-hint-keys\"> Space plays or stops while this panel is focused.</span>";
    }
    const preset = root.querySelector("[data-preset]");
    if (preset) preset.value = currentPreset();
    const st = root.querySelector("[data-status]");
    if (st && playing) {
      st.textContent = scoreLeading()
        ? "Playing with the score at " + activeBpm() + " BPM. The score tempo is in charge."
        : "Playing at " + pattern.bpm + " BPM.";
    } else if (st && !playing && /^Playing /.test(st.textContent)) st.textContent = "Stopped.";
  }
  function paintGrid(root) {
    const grid = root.querySelector("[data-grid]");
    const pager = root.querySelector("[data-pager]");
    if (!grid) return;
    const small = compact(root);
    if (pager) {
      pager.hidden = !small;
      pager.querySelectorAll("[data-page]").forEach((btn) => {
        btn.setAttribute("aria-pressed", (+btn.dataset.page === pageOf(root)) ? "true" : "false");
      });
    }
    grid.classList.toggle("is-compact", small);
    grid.innerHTML = gridHTML(root);
    paintPlayhead();
  }
  function paintPlayhead() {
    views.forEach((host) => {
      host.querySelectorAll(".bm-pad, .bm-num").forEach((el) => el.classList.remove("is-play"));
      if (visualStep < 0) return;
      host.querySelectorAll('[data-step="' + visualStep + '"], .bm-num').forEach((el) => {
        if (el.classList.contains("bm-num")) {
          if (el.textContent === String(visualStep + 1)) el.classList.add("is-play");
        } else el.classList.add("is-play");
      });
    });
  }
  function paintRoot(host) {
    const root = host.querySelector("[data-bm]") || host;
    paintControls(root);
    paintGrid(root);
  }
  function fitAliOS() {
    if (!(window.AliOS && AliOS.running && AliOS.running() && AliOS.fitWindow)) return;
    views.forEach((host) => {
      if (!host.isConnected) return;
      if (!host.closest('.os-win[data-win="beats"]')) return;
      AliOS.fitWindow("beats");
      const body = host.closest(".os-body");
      const picker = host.querySelector("[data-picker]");
      if (body && picker && !picker.hidden && body.scrollHeight > body.clientHeight + 1) {
        picker.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    });
  }
  function paintAll() {
    views.forEach((host) => { if (host.isConnected) paintRoot(host); });
    requestAnimationFrame(fitAliOS);
  }

  function mount(host) {
    if (!host) return () => {};
    host.innerHTML = html();
    const root = host.querySelector("[data-bm]");
    views.add(host);
    bind(root);
    paintRoot(host);
    requestAnimationFrame(() => {
      if (!host.isConnected) return;
      paintRoot(host);
      fitAliOS();
    });
    return () => {
      if (root._bmRo) root._bmRo.disconnect();
      views.delete(host);
      host.innerHTML = "";
      if (!views.size) stop();
    };
  }

  function shareUrl() {
    const url = new URL(location.href);
    url.searchParams.set("beat", encode(pattern));
    url.hash = "studio";
    return url.toString();
  }
  async function share(root) {
    const href = shareUrl();
    try {
      history.replaceState(null, "", href);
    } catch {}
    try {
      await navigator.clipboard.writeText(href);
      status(root, "Share link copied.");
    } catch {
      status(root, href);
    }
    if (window.Achievements) Achievements.unlock("beats-share");
  }

  function ensureOverlay() {
    if (overlay) return overlay;
    overlay = document.createElement("div");
    overlay.id = "beatsOverlay";
    overlay.className = "bm-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="bm-panel" role="dialog" aria-modal="true" aria-labelledby="beatsTitle">' +
        '<div class="bm-panel-bar"><h2 id="beatsTitle">Beats</h2>' +
        '<button type="button" class="bm-btn" data-close>Close</button></div>' +
        '<div class="bm-panel-body" data-host></div>' +
      "</div>";
    document.body.appendChild(overlay);
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-close]")) closeOverlay();
    });
    overlay.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeOverlay();
      }
    });
    return overlay;
  }
  let overlayCleanup = null;
  function showOverlay() {
    const el = ensureOverlay();
    lastFocus = document.activeElement;
    el.hidden = false;
    document.body.classList.add("beats-open");
    if (overlayCleanup) overlayCleanup();
    overlayCleanup = mount(el.querySelector("[data-host]"));
    const play = el.querySelector("[data-act=play]");
    if (play) play.focus();
  }
  function closeOverlay() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    document.body.classList.remove("beats-open");
    if (overlayCleanup) {
      overlayCleanup();
      overlayCleanup = null;
    }
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function inAliOS() {
    return document.body.classList.contains("alios") && window.AliOS && AliOS.running();
  }
  function mountInline() {
    const host = document.getElementById("beatsInline");
    if (!host) return;
    if (host.querySelector("[data-bm]")) {
      inlineMounted = true;
      return;
    }
    mount(host);
    inlineMounted = true;
  }
  function revealInline() {
    closeOverlay();
    mountInline();
    const go = () => {
      const section = document.getElementById("beatsStudio");
      if (!section) return;
      const studio = document.getElementById("studio");
      if (studio && studio.hidden && !inAliOS()) return;
      section.scrollIntoView({
        behavior: reduce() ? "auto" : "smooth",
        block: "start",
      });
      const play = section.querySelector("[data-act=play]");
      if (play) play.focus({ preventScroll: true });
    };
    if (!inAliOS() && location.hash !== "#studio") {
      location.hash = "studio";
      clearTimeout(revealTimer);
      revealTimer = setTimeout(go, 60);
      return;
    }
    requestAnimationFrame(go);
  }
  function open() {
    if (inAliOS()) {
      closeOverlay();
      AliOS.open("beats");
      return;
    }
    revealInline();
  }
  function bindLaunch() {
    document.querySelectorAll("#beatsLaunch, [data-beats-launch]").forEach((btn) => {
      if (btn.dataset.bmBound) return;
      btn.dataset.bmBound = "1";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        revealInline();
      });
    });
  }

  addEventListener("alios:state", () => {
    if (!inAliOS()) return;
    closeOverlay();
    mountInline();
  });
  addEventListener("alios:logout", () => {
    stop();
    closeOverlay();
  });
  addEventListener("site:render", () => {
    bindLaunch();
    mountInline();
  });
  addEventListener("alios:studio", () => {
    bindLaunch();
    mountInline();
  });
  addEventListener("hashchange", () => {
    if (location.hash === "#studio") mountInline();
  });
  addEventListener("studio:score", () => {
    if (playing) paintAll();
  });

  if (window.Achievements) {
    Achievements.register({ id: "beats-play", name: "First groove", hint: "Press Play on the beat maker." });
    Achievements.register({ id: "beats-share", name: "Pass the aux", hint: "Copy a share link for a pattern." });
  }

  window.BeatMaker = {
    mount,
    open,
    reveal: revealInline,
    close: closeOverlay,
    stop,
    playing: () => playing,
    pattern: () => clone(pattern),
    encode: () => encode(pattern),
    decode,
    load(data) { apply(data); },
    nextBarTime,
    followScoreAt,
    releaseScore,
    debug() {
      return {
        playing,
        scheduled,
        audio: ac ? ac.state : "none",
        currentTime: ac ? ac.currentTime : 0,
        visualStep,
        views: views.size,
        timers: !!schedTimer,
        inline: inlineMounted,
        bpm: activeBpm(),
        followScore: scoreLeading(),
        sharedContext: !!(window.SiteAudio && ac && SiteAudio.context && SiteAudio.context() === ac),
        steps: stepLog.slice(),
      };
    },
  };

  function boot() {
    bindLaunch();
    mountInline();
    persist();
    if (openedFromShare) revealInline();
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", boot);
  else boot();
})();
