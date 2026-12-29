/* eartrainer.js — intervals, triads and seventh chords on the home piano.
   Launch from the "ear" button or the terminal (`play ear`, `ear`, `ear-trainer`).
   The same board works on the page and inside AliOS.
   Part of alinategh.com. Plain browser JavaScript, no build step. */
(() => {
  "use strict";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BEST_KEY = "an.ear.best";
  const MODE_KEY = "an.ear.mode";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const MODES = {
    intervals: {
      id: "intervals",
      label: "intervals",
      prompt: "Which interval?",
      items: [
        { id: "m3", name: "Minor 3rd", semis: [3] },
        { id: "M3", name: "Major 3rd", semis: [4] },
        { id: "P4", name: "Perfect 4th", semis: [5] },
        { id: "P5", name: "Perfect 5th", semis: [7] },
        { id: "M6", name: "Major 6th", semis: [9] },
        { id: "P8", name: "Octave", semis: [12] },
      ],
    },
    chords: {
      id: "chords",
      label: "chords",
      prompt: "Which chord?",
      items: [
        { id: "maj", name: "Major", semis: [4, 7] },
        { id: "min", name: "Minor", semis: [3, 7] },
        { id: "dim", name: "Diminished", semis: [3, 6] },
        { id: "aug", name: "Augmented", semis: [4, 8] },
      ],
    },
    sevenths: {
      id: "sevenths",
      label: "7ths",
      prompt: "Which seventh chord?",
      items: [
        { id: "maj7", name: "Major 7th", semis: [4, 7, 11] },
        { id: "dom7", name: "Dominant 7th", semis: [4, 7, 10] },
        { id: "min7", name: "Minor 7th", semis: [3, 7, 10] },
        { id: "hdim7", name: "Half-diminished", semis: [3, 6, 10] },
      ],
    },
  };
  const MODE_IDS = ["intervals", "chords", "sevenths"];
  /* C4–G4 keeps every interval, triad and seventh on the C4–G5 home piano. */
  const ROOTS = [60, 61, 62, 63, 64, 65, 66, 67];
  const WHITE = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76, 77, 79];
  const BLACK = [
    [61, 0], [63, 1], [66, 3], [68, 4], [70, 5],
    [73, 7], [75, 8], [78, 10],
  ];

  let mode = readMode();
  let phase = "idle";
  let token = 0;
  let streak = 0;
  let prompt = null;
  let lastKey = "";
  let bar = null;
  const bound = new WeakSet();

  function readMode() {
    try {
      const v = localStorage.getItem(MODE_KEY);
      return MODE_IDS.includes(v) ? v : "intervals";
    } catch {
      return "intervals";
    }
  }
  function saveMode(id) {
    try { localStorage.setItem(MODE_KEY, id); } catch {}
  }
  function readBest() {
    try {
      const raw = localStorage.getItem(BEST_KEY);
      if (!raw) return { intervals: 0, chords: 0, sevenths: 0, overall: 0 };
      if (/^\d+$/.test(raw)) {
        const n = +raw || 0;
        return { intervals: n, chords: n, sevenths: n, overall: n };
      }
      const v = JSON.parse(raw);
      return {
        intervals: +v.intervals || 0,
        chords: +v.chords || 0,
        sevenths: +v.sevenths || 0,
        overall: +v.overall || 0,
      };
    } catch {
      return { intervals: 0, chords: 0, sevenths: 0, overall: 0 };
    }
  }
  function saveBest(next) {
    try { localStorage.setItem(BEST_KEY, JSON.stringify(next)); } catch {}
  }
  function noteName(m) {
    if (window.SitePiano && SitePiano.noteName) return SitePiano.noteName(m);
    const names = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
    return names[m % 12] + (Math.floor(m / 12) - 1);
  }
  function namesOf(notes) {
    return notes.map(noteName).join(" – ");
  }
  function pianoBox() {
    return document.querySelector(".piano-box");
  }
  function keysHTML() {
    const nW = WHITE.length;
    const whites = WHITE.map((m) =>
      '<i class="ear-wk" data-midi="' + m + '"></i>'
    ).join("");
    const blacks = BLACK.map(([m, after]) => {
      const left = ((after + 1) * 100) / nW - (100 / nW) * 0.31;
      const width = (100 / nW) * 0.62;
      return '<i class="ear-bk" data-midi="' + m + '" style="width:calc(' + width + '%);left:calc(' + left + '%)"></i>';
    }).join("");
    return whites + blacks;
  }
  function ensureBar() {
    const box = pianoBox();
    if (!box) return null;
    let el = document.getElementById("earGame");
    if (!el || !box.contains(el)) {
      if (el) el.remove();
      el = document.createElement("div");
      el.id = "earGame";
      el.className = "ear-game";
      el.hidden = true;
      el.innerHTML =
        '<div class="ear-top">' +
          '<span class="ear-kicker">ear trainer</span>' +
          '<span>streak <b id="earStreak">0</b></span>' +
          '<span>best <b id="earBest">0</b></span>' +
          '<button type="button" class="ear-stop" id="earStop">stop</button>' +
        "</div>" +
        '<div class="ear-modes" role="tablist" aria-label="Ear trainer modes">' +
          MODE_IDS.map((id) =>
            '<button type="button" class="ear-mode" role="tab" data-mode="' + id + '" id="earMode-' + id + '">' +
            MODES[id].label + "</button>"
          ).join("") +
        "</div>" +
        '<p class="ear-status" id="earStatus" aria-live="polite"></p>' +
        '<p class="ear-notes" id="earNotes" hidden></p>' +
        '<div class="ear-keys" id="earKeys" aria-hidden="true">' + keysHTML() + "</div>" +
        '<div class="ear-tools">' +
          '<button type="button" class="ear-replay" id="earReplay">replay <kbd>R</kbd></button>' +
        "</div>" +
        '<div class="ear-answers" id="earAnswers" role="group" aria-label="Answers"></div>';
      const actions = box.querySelector(".piano-actions");
      box.insertBefore(el, actions ? actions.nextSibling : null);
      el.querySelector("#earStop").addEventListener("click", stop);
      el.querySelector("#earReplay").addEventListener("click", () => replay());
      el.querySelectorAll(".ear-mode").forEach((btn) => {
        btn.addEventListener("click", () => setMode(btn.dataset.mode));
      });
    }
    bar = el;
    paintModes();
    paintAnswers();
    paint();
    return el;
  }

  function paint() {
    const s = document.getElementById("earStreak");
    const b = document.getElementById("earBest");
    const best = readBest();
    if (s) s.textContent = String(streak);
    if (b) b.textContent = String(Math.max(best[mode] || 0, best.overall || 0, streak));
  }
  function paintModes() {
    if (!bar) return;
    bar.querySelectorAll(".ear-mode").forEach((btn) => {
      const on = btn.dataset.mode === mode;
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.classList.toggle("is-on", on);
    });
  }
  function paintAnswers() {
    const wrap = document.getElementById("earAnswers");
    if (!wrap) return;
    const items = MODES[mode].items;
    wrap.dataset.count = String(items.length);
    wrap.innerHTML = items.map((item, i) =>
      '<button type="button" class="ear-answer" data-id="' + item.id + '">' +
        "<b>" + item.name + "</b><small>" + (i + 1) + "</small>" +
      "</button>"
    ).join("");
    wrap.querySelectorAll(".ear-answer").forEach((btn) => {
      btn.addEventListener("click", () => guess(btn.dataset.id));
    });
  }
  function status(text) {
    const el = document.getElementById("earStatus");
    if (el) el.textContent = text;
  }
  function showNotes(text) {
    const el = document.getElementById("earNotes");
    if (!el) return;
    if (!text) {
      el.hidden = true;
      el.textContent = "";
      return;
    }
    el.hidden = false;
    el.textContent = text;
  }
  function setPiano(playing) {
    const piano = document.getElementById("homePiano");
    if (piano) piano.hidden = playing;
  }
  function hideEcho() {
    const echo = document.getElementById("echoGame");
    if (echo) echo.hidden = true;
  }
  function clearLights() {
    if (!bar) return;
    bar.querySelectorAll(".ear-wk, .ear-bk").forEach((k) => k.classList.remove("is-on", "is-bad"));
    bar.querySelectorAll(".ear-answer").forEach((b) => b.classList.remove("is-right", "is-wrong", "is-pick"));
    bar.classList.remove("is-right", "is-wrong");
  }
  function lightNotes(notes, bad) {
    if (!bar) return;
    notes.forEach((m) => {
      const key = bar.querySelector('[data-midi="' + m + '"]');
      if (!key) return;
      key.classList.add("is-on");
      if (bad) key.classList.add("is-bad");
    });
  }
  function playMidi(midi, dur) {
    if (window.SitePiano) window.SitePiano.play(midi, dur, "ear");
    lightNotes([midi], false);
    const hold = reduce() ? 90 : 180;
    setTimeout(() => {
      if (!bar) return;
      const key = bar.querySelector('[data-midi="' + midi + '"]');
      if (key && phase !== "feedback") key.classList.remove("is-on");
    }, hold);
  }

  function bindLaunch() {
    const btn = document.getElementById("earLaunch");
    if (!btn || bound.has(btn)) return;
    bound.add(btn);
    btn.addEventListener("click", () => {
      if (document.body.classList.contains("editing")) return;
      if (document.body.classList.contains("alios")) {
        dispatchEvent(new CustomEvent("alios:ear"));
        return;
      }
      start();
    });
  }

  function pickPrompt() {
    const items = MODES[mode].items;
    let item, root, key, guard = 0;
    do {
      item = items[Math.floor(Math.random() * items.length)];
      root = ROOTS[Math.floor(Math.random() * ROOTS.length)];
      key = mode + ":" + item.id + ":" + root;
      guard += 1;
    } while (key === lastKey && guard < 24);
    lastKey = key;
    const notes = [root].concat(item.semis.map((s) => root + s));
    return { item, root, notes, key };
  }

  async function playPrompt(my) {
    const current = prompt;
    if (!current) return;
    phase = "listen";
    clearLights();
    showNotes("");
    status("Listen…");
    const gap = reduce() ? 260 : 460;
    const hold = reduce() ? 0.45 : 0.7;
    const live = () => token === my && prompt === current;
    if (mode === "intervals") {
      playMidi(current.notes[0], hold);
      await wait(gap);
      if (!live()) return;
      playMidi(current.notes[1], hold);
      await wait(gap);
      if (!live()) return;
      current.notes.forEach((m) => playMidi(m, hold + 0.25));
      await wait(gap + 80);
    } else {
      for (let i = 0; i < current.notes.length; i++) {
        if (!live()) return;
        playMidi(current.notes[i], hold);
        await wait(reduce() ? 180 : 280);
      }
      if (!live()) return;
      current.notes.forEach((m) => playMidi(m, hold + 0.35));
      await wait(gap + 120);
    }
    if (!live()) return;
    phase = "answer";
    status(MODES[mode].prompt + "  ·  replay with R");
  }

  function round() {
    prompt = pickPrompt();
    playPrompt(token);
  }

  function replay() {
    if (!playing() && phase !== "feedback") return;
    token += 1;
    playPrompt(token);
  }

  function milestones() {
    const A = window.Achievements;
    if (!A) return;
    if (streak >= 5) A.unlock("ear-five");
    if (streak >= 10) A.unlock("ear-ten");
    if (mode === "sevenths" && streak >= 5) A.unlock("ear-sevenths");
  }

  function guess(id) {
    if (phase !== "answer" || !prompt) return;
    const my = token;
    const right = id === prompt.item.id;
    phase = "feedback";
    clearLights();
    lightNotes(prompt.notes, !right);
    showNotes(namesOf(prompt.notes));
    prompt.notes.forEach((m) => {
      if (window.SitePiano) window.SitePiano.play(m, 0.95, "ear");
    });
    if (bar) {
      bar.classList.toggle("is-right", right);
      bar.classList.toggle("is-wrong", !right);
      bar.querySelectorAll(".ear-answer").forEach((btn) => {
        if (btn.dataset.id === prompt.item.id) btn.classList.add("is-right");
        if (btn.dataset.id === id) btn.classList.add("is-pick");
        if (btn.dataset.id === id && !right) btn.classList.add("is-wrong");
      });
    }
    if (right) {
      streak += 1;
      const best = readBest();
      best[mode] = Math.max(best[mode] || 0, streak);
      best.overall = Math.max(best.overall || 0, streak);
      saveBest(best);
      status("Yes. " + prompt.item.name + ".");
      milestones();
    } else {
      streak = 0;
      status("Not quite. It was " + prompt.item.name + ".");
    }
    paint();
    const pause = reduce() ? 900 : 1700;
    setTimeout(() => {
      if (token !== my) return;
      round();
    }, pause);
  }

  function setMode(id) {
    if (!MODE_IDS.includes(id) || id === mode) return;
    mode = id;
    saveMode(id);
    streak = 0;
    paintModes();
    paintAnswers();
    paint();
    if (!playing() && phase !== "feedback") return;
    token += 1;
    round();
  }

  function start(tries) {
    tries = tries || 0;
    if (!ensureBar()) {
      if (tries < 12) setTimeout(() => start(tries + 1), 200);
      return;
    }
    if (window.EchoGame) {
      if (EchoGame.hide) EchoGame.hide();
      else EchoGame.stop();
    }
    hideEcho();
    token += 1;
    streak = 0;
    prompt = null;
    phase = "listen";
    bar.hidden = false;
    setPiano(true);
    paintModes();
    paintAnswers();
    paint();
    if (!document.body.classList.contains("alios")) {
      bar.scrollIntoView({ behavior: reduce() ? "auto" : "smooth", block: "center" });
    }
    const replayBtn = bar.querySelector("#earReplay");
    if (replayBtn) replayBtn.focus();
    round();
  }

  function stop() {
    token += 1;
    phase = "idle";
    prompt = null;
    streak = 0;
    if (bar) {
      bar.hidden = true;
      clearLights();
      showNotes("");
    }
    setPiano(false);
    paint();
  }

  function playing() {
    return phase === "listen" || phase === "answer" || phase === "feedback";
  }

  function typingIn(t) {
    if (!t) return false;
    if (t.closest && t.closest("input, textarea, select, #tty")) return true;
    return !!t.isContentEditable;
  }

  addEventListener("keydown", (e) => {
    if (!playing()) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tty = document.getElementById("tty");
    if (tty && !tty.hidden && tty.contains(document.activeElement)) return;
    if (typingIn(e.target) || typingIn(document.activeElement)) return;
    const key = String(e.key || "");
    if (key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      stop();
      return;
    }
    if (key === "r" || key === "R") {
      e.preventDefault();
      e.stopPropagation();
      replay();
      return;
    }
    if (!/^[1-6]$/.test(key)) return;
    const items = MODES[mode].items;
    const idx = +key - 1;
    if (idx >= items.length) return;
    e.preventDefault();
    e.stopPropagation();
    guess(items[idx].id);
  }, true);

  addEventListener("site:render", () => {
    bindLaunch();
    if (playing()) {
      const fresh = ensureBar();
      if (fresh) {
        fresh.hidden = false;
        setPiano(true);
        paint();
        if (prompt) {
          if (phase === "feedback") {
            lightNotes(prompt.notes, bar.classList.contains("is-wrong"));
            showNotes(namesOf(prompt.notes));
          }
        }
      }
    } else {
      ensureBar();
    }
  });

  window.EarTrainer = {
    start,
    stop,
    playing,
    replay,
  };
  if (document.getElementById("earLaunch")) bindLaunch();
})();
