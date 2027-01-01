/* sales.js — the sales page: the unit's LCD and keys, the VU meters, scroll reveals, the Toronto clock and copy buttons. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the LCD: ten 14-segment characters, "!" is a blank of full width in DSEG ---------- */
  const W = 10;
  const seg = (s) => s.toUpperCase().replace(/ /g, "!").padStart(W + (s.match(/\./g) || []).length, "!");
  const READOUTS = [
    ["121% TGT", "Average monthly sales target · HUGO BOSS"],
    ["RANK #1", "Top salesperson every month since training"],
    ["$43K /MO", "Personal sales a month · about $10K a week"],
    ["$20K /WK", "Holiday weeks, when the store sells ~$125K a month"],
    ["100+ BOOK", "Clients in my book, tracked in the MOCA CRM"],
    ["2.2 UPT", "Units per transaction at a $200 average sale"],
    ["92-126%", "The store's target, before and after I coached the team"],
    ["115% 27MO", "Average over 27 months at Ralph Lauren"],
    ["4.6/5 APP", "Merchant rating of the SaaS app I helped build"],
  ];
  const ROLES = {
    bdr: ["BDR READY", "<b>BDR / SDR · ready now.</b> I open conversations with strangers all day, and every follow-up lives in a 100+ client book in the CRM."],
    ae: ["AE NEXT", "<b>Account Executive · next seat.</b> 121% of target comes from discovery and consultative selling, with a 2.2 UPT from upselling."],
    se: ["SE COMPAT", "<b>Sales Engineer · compatible.</b> A CS degree and two years shipping a SaaS app: I can demo the API and explain it to the buyer."],
  };
  const lcd = $(".lcd"), text = $("#lcdText"), sub = $("#lcdSub"), fit = $("#roleFit");
  const dots = $$(".lcd-dots i");
  let idx = 0, timer = 0, userTouched = false;

  function show(main, caption, label) {
    if (!text) return;
    text.textContent = seg(main);
    sub.textContent = caption;
    lcd.setAttribute("aria-label", label || caption);
    if (!reduce) { text.classList.remove("flick"); void text.offsetWidth; text.classList.add("flick"); }
  }
  function showReadout(i) {
    idx = (i + READOUTS.length) % READOUTS.length;
    const [m, c] = READOUTS[idx];
    show(m, c, m.replace(/!/g, " ") + ": " + c);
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
  if (text) { showReadout(0); loop(); }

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
    vu.dataset.a = ang(Number(getComputedStyle(vu).getPropertyValue("--v")) || 100);
  });
  function swing(vu) {
    const needle = $(".vu-needle", vu), target = Number(vu.dataset.a);
    if (reduce) { needle.style.setProperty("--a", target + "deg"); return; }
    const t0 = performance.now(), from = -60, D = 1500;
    (function step(now) {
      const k = Math.min(1, (now - t0) / D);
      /* a damped spring: overshoots the reading a little and settles, like a real needle */
      const e = 1 - Math.exp(-5.2 * k) * Math.cos(10 * k);
      const jitter = k >= 1 ? 0 : (Math.random() - .5) * .6 * (1 - k);
      needle.style.setProperty("--a", (from + (target - from) * e + jitter).toFixed(2) + "deg");
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- reveals ---------- */
  const revealEls = $$(".reveal");
  $$(".cycle li").forEach((li, i) => li.style.setProperty("--d", i * 0.12 + "s"));
  $$(".meters .vu, .compat .card, .tapes .tape").forEach((e, i, all) => e.style.setProperty("--d", (i % 4) * 0.09 + "s"));
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      if (en.target.classList.contains("vu")) setTimeout(() => swing(en.target), 200);
      io.unobserve(en.target);
    }), { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    revealEls.forEach((e) => io.observe(e));
  } else {
    revealEls.forEach((e) => e.classList.add("in"));
    $$(".vu").forEach(swing);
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
