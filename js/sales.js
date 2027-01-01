/* sales.js — the sales page: the unit's LCD and keys, the VU meters, scroll reveals, the Toronto clock and copy buttons. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the display: ten 5×7 dot-matrix cells (js/dotmatrix.js) ---------- */
  const READOUTS = [
    ["121% TGT", "Average monthly sales target · HUGO BOSS"],
    ["RANK #1", "Top salesperson every month since training"],
    ["$43K /MO", "Personal sales a month · about $10K a week"],
    ["$20K /WK", "Holiday weeks, when the store sells ~$125K a month"],
    ["100+ BOOK", "Clients in my book, tracked in the MOCA CRM"],
    ["2.2 UPT", "Units per transaction at a $200 average sale"],
    ["92>126%", "The store's target, before and after I coached the team"],
    ["115% 27MO", "Average over 27 months at Ralph Lauren"],
    ["4.6/5 APP", "Merchant rating of the SaaS app I helped build"],
  ];
  const ROLES = {
    bdr: ["BDR READY", "<b>BDR / SDR · ready now.</b> I open conversations with strangers all day, and every follow-up lives in a 100+ client book in the CRM."],
    ae: ["AE NEXT", "<b>Account Executive · next seat.</b> 121% of target comes from discovery and consultative selling, with a 2.2 UPT from upselling."],
    se: ["SE COMPAT", "<b>Sales Engineer · compatible.</b> A CS degree and two years shipping a SaaS app: I can demo the API and explain it to the buyer."],
  };
  const lcd = $(".lcd"), canvas = $("#lcdMatrix"), sub = $("#lcdSub"), fit = $("#roleFit");
  const dots = $$(".lcd-dots i");
  const matrix = canvas && window.DotMatrix ? window.DotMatrix(canvas, { cells: 10 }) : null;
  let idx = 0, timer = 0, userTouched = false;

  function show(main, caption, label) {
    if (matrix) matrix.show(main);
    sub.textContent = caption;
    lcd.setAttribute("aria-label", label || main + ": " + caption);
  }
  function showReadout(i) {
    idx = (i + READOUTS.length) % READOUTS.length;
    const [m, c] = READOUTS[idx];
    show(m, c);
    dots.forEach((d, k) => d.classList.toggle("on", k === idx % dots.length));
  }
  function loop() {
    clearTimeout(timer);
    if (reduce || userTouched) return;
    timer = setTimeout(() => { if (!document.hidden) showReadout(idx + 1); loop(); }, 3200);
  }
  $$(".step").forEach((b) => b.addEventListener("click", () => { userTouched = true; clearTimeout(timer); showReadout(idx + Number(b.dataset.step)); }));
  $$(".rk").forEach((b) => b.addEventListener("click", () => {
    $$(".rk").forEach((o) => { o.classList.toggle("is-on", o === b); o.setAttribute("aria-checked", String(o === b)); });
    const [m, f] = ROLES[b.dataset.role];
    fit.innerHTML = f;
    show(m, "Role selected · press ▶ for the numbers", f.replace(/<[^>]+>/g, ""));
    dots.forEach((d) => d.classList.remove("on"));
    userTouched = true; clearTimeout(timer);
    idx = -1;
  }));
  if (lcd) { showReadout(0); loop(); }
  window.salesUnit = { show };

  /* ---------- finishes: signal (default), cobalt, night ---------- */
  const FIN_BG = { signal: "#eeebe4", cobalt: "#ecece9", night: "#171715" };
  const fins = $$(".fin");
  function setFinish(name, save) {
    if (!FIN_BG[name]) name = "signal";
    if (name === "signal") delete document.documentElement.dataset.salesTheme; else document.documentElement.dataset.salesTheme = name;
    fins.forEach((f) => f.setAttribute("aria-checked", String(f.dataset.fin === name)));
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = FIN_BG[name];
    if (save) try { localStorage.setItem("an.salesTheme", name); } catch {}
    if (window.miniAli) dispatchEvent(new Event("mini:config"));
  }
  setFinish(document.documentElement.dataset.salesTheme || "signal", false);
  fins.forEach((f) => f.addEventListener("click", () => setFinish(f.dataset.fin, true)));

  /* ---------- VU meters: scale 60%–140%, 100% straight up, 1.5° per point ---------- */
  const NS = "http://www.w3.org/2000/svg";
  const CX = 100, CY = 108, R = 78;
  const ang = (v) => (Math.max(58, Math.min(142, v)) - 100) * 1.5;
  const pt = (a, r) => { const t = (a - 90) * Math.PI / 180; return [CX + r * Math.cos(t), CY + r * Math.sin(t)]; };
  const arc = (a0, a1, r) => { const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r); return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  function el(name, attrs, parent) { const e = document.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; }
  $$(".vu").forEach((vu) => {
    const svg = $("svg", vu);
    svg.setAttribute("viewBox", "0 0 200 118");
    $(".vu-arc", vu).setAttribute("d", arc(-60, 60, R));
    $(".vu-hot", vu).setAttribute("d", arc(0, 60, R + 3));
    const g = $(".vu-ticks", vu);
    for (let v = 60; v <= 140; v += 5) {
      const a = ang(v), major = v % 20 === 0, hot = v >= 100;
      const [x0, y0] = pt(a, R - (major ? 10 : 6)), [x1, y1] = pt(a, R);
      el("line", { x1: x0, y1: y0, x2: x1, y2: y1, class: (major ? "major " : "") + (hot ? "hot" : "") }, g);
      if (major) { const [tx, ty] = pt(a, R - 20); el("text", { x: tx, y: ty + 3, class: hot ? "hot" : "" }, g).textContent = v; }
    }
    el("text", { x: CX, y: 70, class: "vu-word" }, g).textContent = "% TARGET";
    vu.dataset.v = Number(getComputedStyle(vu).getPropertyValue("--v")) || 100;
    if (!reduce) { $(".vu-read b", vu).textContent = "0%"; $(".vu-needle", vu).style.setProperty("--a", "-60deg"); }
  });

  /* the reading counts up from 0 while the needle follows it (pinned at the stop until 60%),
     then the needle gives a very small wiggle as it settles on the number */
  function swing(vu) {
    const needle = $(".vu-needle", vu), num = $(".vu-read b", vu), target = Number(vu.dataset.v);
    if (reduce) { needle.style.setProperty("--a", ang(target) + "deg"); num.textContent = target + "%"; return; }
    const t0 = performance.now(), D = 1700, WIG = 650;
    (function step(now) {
      const t = now - t0;
      if (t < D) {
        const k = t / D, e = 1 - Math.pow(1 - k, 3), v = target * e;
        num.textContent = Math.round(v) + "%";
        needle.style.setProperty("--a", ang(v).toFixed(2) + "deg");
      } else {
        num.textContent = target + "%";
        const w = Math.min(1, (t - D) / WIG);
        const wiggle = Math.sin(w * Math.PI * 4) * 1.1 * (1 - w);
        needle.style.setProperty("--a", (ang(target) + wiggle).toFixed(2) + "deg");
        if (w >= 1) return;
      }
      requestAnimationFrame(step);
    })(t0);
  }

  /* the bold figures in the datasheet count up from 0 too */
  const sheetNums = $$(".datasheet dd b").map((b) => {
    const src = b.textContent, parts = [];
    src.replace(/(\d+(?:\.\d+)?)|([^\d]+)/g, (m, n, t) => { parts.push(n ? { n: parseFloat(n), d: (n.split(".")[1] || "").length } : { t }); });
    return { b, src, parts };
  }).filter((x) => x.parts.some((p) => p.n));
  function countUp(x) {
    if (reduce) { x.b.textContent = x.src; return; }
    const t0 = performance.now(), D = 1200;
    (function step(now) {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
      x.b.textContent = x.parts.map((p) => (p.t !== undefined ? p.t : (p.n * e).toFixed(p.d))).join("");
      if (k < 1) requestAnimationFrame(step); else x.b.textContent = x.src;
    })(t0);
  }
  if (!reduce) sheetNums.forEach((x) => { x.b.textContent = x.parts.map((p) => (p.t !== undefined ? p.t : (0).toFixed(p.d))).join(""); });

  /* ---------- reveals ---------- */
  const revealEls = $$(".reveal");
  $$(".cycle li").forEach((li, i) => li.style.setProperty("--d", i * 0.12 + "s"));
  $$(".meters .vu, .compat .card, .tapes .tape").forEach((e, i, all) => e.style.setProperty("--d", (i % 4) * 0.09 + "s"));
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      if (en.target.classList.contains("vu")) setTimeout(() => swing(en.target), 200);
      if (en.target.classList.contains("datasheet")) sheetNums.forEach((x, i) => setTimeout(() => countUp(x), i * 60));
      io.unobserve(en.target);
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revealEls.forEach((e) => io.observe(e));
  } else {
    revealEls.forEach((e) => e.classList.add("in"));
    $$(".vu").forEach(swing);
    sheetNums.forEach(countUp);
  }

  /* ---------- manual nav: mark the section in view ---------- */
  const links = $$(".manual-nav a");
  if ("IntersectionObserver" in window && links.length) {
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const spy = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("is-here", a === map.get(en.target.id)));
    }), { rootMargin: "-45% 0px -50% 0px" });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }

  /* ---------- Toronto clock ---------- */
  const clock = $("#torTime");
  if (clock) {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", hour: "2-digit", minute: "2-digit", hour12: false });
    const tick = () => { clock.textContent = f.format(new Date()); };
    tick(); setInterval(tick, 15000);
  }

  /* ---------- copy email ---------- */
  const toast = $(".toast");
  let toastT = 0;
  function say(msg) { toast.textContent = msg; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, 2200); }
  $$("[data-copy]").forEach((b) => b.addEventListener("click", async () => {
    const v = b.dataset.copy;
    try { await navigator.clipboard.writeText(v); say("Email copied: " + v); }
    catch {
      const r = document.createRange(), t = $(".support-mail"); r.selectNodeContents(t);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r); say("Selected, press Ctrl+C to copy");
    }
    if (window.miniAli) try { window.miniAli.say("Talk soon!"); } catch {}
  }));
})();
