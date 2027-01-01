/* Welcome teasers. Typing and the orb stop when the visitor asks for less motion. */
(() => {
  "use strict";
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const out = document.getElementById("termOut");
  const lines = [
    "ali@dev:~$ whoami",
    "Ali Nategh",
    "ali@dev:~$ ls projects",
    "Mergify    MarketMate",
    "ali@dev:~$ play piano",
    "♪  the hall is open",
  ];

  function showAll() {
    if (out) out.textContent = lines.join("\n");
  }

  if (!out || reduce) showAll();
  else {
    let line = 0;
    let ch = 0;
    let buf = "";
    const tick = () => {
      if (line >= lines.length) return;
      const current = lines[line];
      if (ch <= current.length) {
        out.textContent = buf + current.slice(0, ch);
        ch += 1;
        setTimeout(tick, 22);
      } else {
        buf += current + "\n";
        line += 1;
        ch = 0;
        setTimeout(tick, 280);
      }
    };
    tick();
  }

  if (!reduce) {
    document.querySelectorAll("[data-count]").forEach((el) => {
      const end = Number(el.dataset.count);
      const prefix = el.dataset.prefix || "";
      const suffix = el.dataset.suffix || "";
      const delay = Number(el.closest("li") ? [...el.closest("ul").children].indexOf(el.closest("li")) : 0) * 120;
      const start = performance.now() + delay;
      const tick = (now) => {
        if (now < start) {
          requestAnimationFrame(tick);
          return;
        }
        const t = Math.min(1, (now - start) / 2000);
        const eased = 1 - Math.pow(1 - t, 3);
        el.textContent = prefix + Math.round(end * eased) + suffix;
        if (t < 1) requestAnimationFrame(tick);
      };
      el.textContent = prefix + "0" + suffix;
      requestAnimationFrame(tick);
    });
  }

  const canvas = document.getElementById("orb");
  if (!canvas) return;
  const g = canvas.getContext("2d");
  const pts = Array.from({ length: 90 }, (_, i) => {
    const y = 1 - (i / 89) * 2;
    const r = Math.sqrt(1 - y * y);
    const t = i * 2.399;
    return { x: Math.cos(t) * r, y, z: Math.sin(t) * r };
  });
  let rot = 0;
  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    g.clearRect(0, 0, w, h);
    const accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#e2b25a";
    rot += reduce ? 0 : 0.008;
    pts.forEach((p) => {
      const x = p.x * Math.cos(rot) - p.z * Math.sin(rot);
      const z = p.x * Math.sin(rot) + p.z * Math.cos(rot);
      const s = 0.55 + (z + 1) * 0.28;
      g.fillStyle = accent;
      g.globalAlpha = 0.35 + (z + 1) * 0.3;
      g.beginPath();
      g.arc(w / 2 + x * 78, h / 2 + p.y * 78, s * 1.6, 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;
    if (!reduce) requestAnimationFrame(draw);
  }
  draw();
})();
