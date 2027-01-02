/* sales.js — the sales page: the unit's LCD and keys, the VU meters, scroll reveals, the Toronto clock and copy buttons. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- the display: ten 5×7 dot-matrix cells (js/dotmatrix.js) ---------- */
  const READOUTS = [
    ["121% QUOTA", "Average monthly quota attainment · HUGO BOSS"],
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
    ae: ["AE NEXT", "<b>Account Executive · next seat.</b> 121% of quota comes from discovery and consultative selling, with a 2.2 UPT from upselling."],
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
  /* ---------- personal links: /sales/?for=Shopify greets that company ---------- */
  const clean = (v) => String(v || "").replace(/[^\p{L}\p{N} &.'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);
  let company = clean(new URLSearchParams(location.search).get("for"));
  try { if (company) sessionStorage.setItem("an.for", company); else company = clean(sessionStorage.getItem("an.for")); } catch {}
  if (company) {
    document.title = `Ali Nategh | Sales · for ${company}`;
    const over = $("#overline"); if (over) over.textContent = `Operating manual · Prepared for the ${company} team`;
    const serial = $("#serial"); if (serial) serial.textContent = ("For " + company).toUpperCase().slice(0, 26);
    const lede = $("#lede");
    if (lede) { const hi = document.createElement("b"); hi.textContent = `Hi, ${company} team. `; lede.prepend(hi); }
    setTimeout(() => { if (window.miniAli) try { window.miniAli.say(`Hi, ${company}!`); } catch {} }, 2600);
  }

  if (lcd) {
    if (company && matrix) {
      const hello = `HI ${company} TEAM`;
      sub.textContent = `Prepared for the ${company} team`;
      lcd.setAttribute("aria-label", `Hi ${company} team`);
      if (hello.length <= 10) { matrix.show(hello); setTimeout(() => { if (!userTouched) { showReadout(0); loop(); } }, 2600); }
      else matrix.marquee(hello, () => { if (!userTouched) { showReadout(0); loop(); } });
    } else { showReadout(0); loop(); }
  }
  window.salesUnit = { show };

  /* ---------- booking: body[data-booking] holds a scheduling link; without one, the buttons send an email ---------- */
  const booking = (document.body.dataset.booking || "").trim();
  $$("[data-book]").forEach((a) => {
    if (/^https:\/\//.test(booking)) {
      let url = booking;
      try {
        const u = new URL(booking);
        /* Calendly and Cal.com keep utm fields on the booking, so you can see which link it came from */
        if (/(^|\.)(calendly\.com|cal\.com)$/.test(u.hostname)) { u.searchParams.set("utm_source", "alinategh.com"); if (company) u.searchParams.set("utm_campaign", company); }
        url = u.href;
      } catch {}
      a.href = url; a.target = "_blank"; a.rel = "noopener";
    } else if (company) {
      a.href = "mailto:AliNategh.Pro@gmail.com?subject=" + encodeURIComponent(`Let's book a call (${company})`);
    }
  });

  /* ---------- finishes: a dropdown like the developer site's theme menu ---------- */
  const FINISHES = {
    /* swatches read like the developer site's theme menu: page, surface, accent, display */
    navy: { label: "Navy & brass", sw: ["#0f1522", "#1d2639", "#c9a45c", "#e6c27a"] },
    night: { label: "Night", sw: ["#171715", "#2a2926", "#ffb03a", "#efebe2"] },
    sage: { label: "Sage", sw: ["#151816", "#262b27", "#a3c2a0", "#9fe3a6"] },
    slate: { label: "Slate & ice", sw: ["#14171b", "#272c33", "#9cc3e0", "#a9d8ff"] },
    ivory: { label: "Ivory & oxblood", sw: ["#f3f0e8", "#dfdbd2", "#7d2a33", "#f2b36b"] },
  };
  const finBtn = $(".finish-btn"), finMenu = $("#finishMenu");
  const current = () => document.documentElement.dataset.salesTheme || "navy";
  function renderFinishes() {
    const cur = current();
    finMenu.innerHTML = Object.entries(FINISHES).map(([k, f]) =>
      `<button type="button" role="menuitemradio" aria-checked="${k === cur}" data-fin="${k}"><span class="sw" aria-hidden="true">${f.sw.map((c) => `<i style="background:${c}"></i>`).join("")}</span>${f.label}${k === "navy" ? ' <small class="fm-def">default</small>' : ""}</button>`).join("");
  }
  function setFinish(name, save) {
    if (!FINISHES[name]) name = "navy";
    if (name === "navy") delete document.documentElement.dataset.salesTheme; else document.documentElement.dataset.salesTheme = name;
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = FINISHES[name].sw[0];
    if (save) try { name === "navy" ? localStorage.removeItem("an.salesTheme") : localStorage.setItem("an.salesTheme", name); } catch {}
    if (window.miniAli) dispatchEvent(new Event("mini:config"));
    renderFinishes();
  }
  function openMenu(open) {
    finMenu.hidden = !open; finBtn.setAttribute("aria-expanded", String(open));
    if (open) { renderFinishes(); const on = finMenu.querySelector('[aria-checked="true"]'); if (on) on.focus(); }
  }
  if (finBtn && finMenu) {
    setFinish(current(), false);
    finBtn.addEventListener("click", (e) => { e.stopPropagation(); openMenu(finMenu.hidden); });
    finMenu.addEventListener("click", (e) => { const b = e.target.closest("[data-fin]"); if (!b) return; setFinish(b.dataset.fin, true); openMenu(false); finBtn.focus(); });
    finMenu.addEventListener("keydown", (e) => {
      const items = $$("[data-fin]", finMenu), i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus(); }
    });
    document.addEventListener("click", (e) => { if (!finMenu.hidden && !e.target.closest(".finish")) openMenu(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !finMenu.hidden) { openMenu(false); finBtn.focus(); } });
  }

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
    el("text", { x: CX, y: 70, class: "vu-word" }, g).textContent = vu.dataset.word || "% QUOTA";
    vu.dataset.v = Number(getComputedStyle(vu).getPropertyValue("--v")) || 100;
    if (!reduce) { $(".vu-read b", vu).textContent = "0%"; $(".vu-needle", vu).style.setProperty("--a", "-60deg"); }
  });

  /* the reading counts up from 0 while the needle follows it (pinned at the stop until 60%).
     Once it lands the needle never sits quite still: a small, restless wobble like a gauge on a running engine. */
  const live = new Set();
  function swing(vu) {
    const needle = $(".vu-needle", vu), num = $(".vu-read b", vu), target = Number(vu.dataset.v);
    if (reduce) { needle.style.setProperty("--a", ang(target) + "deg"); num.textContent = target + "%"; return; }
    const t0 = performance.now(), D = 3600;
    (function step(now) {
      const t = now - t0;
      if (t >= D) { num.textContent = target + "%"; vu._t0 = now; vu._seed = Math.random() * 100; live.add(vu); wake(); return; }
      /* a gentle ease, so the reading climbs steadily instead of racing most of the way at once */
      const k = t / D, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, v = target * e;
      num.textContent = Math.round(v) + "%";
      needle.style.setProperty("--a", ang(v).toFixed(2) + "deg");
      requestAnimationFrame(step);
    })(t0);
  }
  let idle = true;
  function wobble(now) {
    if (document.hidden || !live.size) { idle = true; return; }
    live.forEach((vu) => {
      const t = (now - vu._t0) / 1000, s = vu._seed;
      /* a landing bounce that settles into a steady flutter made of three uneven sines */
      const land = Math.exp(-t * 3) * Math.sin(t * 22) * 2.4;
      const flutter = Math.sin(t * 9.3 + s) * 0.55 + Math.sin(t * 17.1 + s * 2) * 0.3 + Math.sin(t * 3.7 + s * 3) * 0.45;
      $(".vu-needle", vu).style.setProperty("--a", (ang(Number(vu.dataset.v)) + land + flutter).toFixed(2) + "deg");
    });
    requestAnimationFrame(wobble);
  }
  function wake() { if (idle && live.size && !document.hidden) { idle = false; requestAnimationFrame(wobble); } }
  document.addEventListener("visibilitychange", wake);
  /* stop the wobble for meters scrolled out of view */
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver((es) => es.forEach((en) => {
      const vu = en.target; if (!vu._t0) return;
      if (en.isIntersecting) { live.add(vu); wake(); } else live.delete(vu);
    }));
    $$(".vu").forEach((v) => seen.observe(v));
  }

  /* the bold figures in the datasheet count up from 0 too */
  const sheetNums = $$(".datasheet dd b").map((b) => {
    const src = b.textContent, parts = [];
    src.replace(/(\d+(?:\.\d+)?)|([^\d]+)/g, (m, n, t) => { parts.push(n ? { n: parseFloat(n), d: (n.split(".")[1] || "").length } : { t }); });
    return { b, src, parts };
  }).filter((x) => x.parts.some((p) => p.n));
  function countUp(x) {
    if (reduce) { x.b.textContent = x.src; return; }
    const t0 = performance.now(), D = 2800;
    (function step(now) {
      const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 2);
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

  /* ---------- reading progress: the margin line draws down the page, and the manual nav fills
     section by section (on phones, the five-part bar under the strip) ---------- */
  const rule = $(".margin-rule"), ink = rule && $("i", rule), nib = rule && $("b", rule);
  const bars = $$(".read-bar i");
  const parts = $$(".manual-nav a").map((a, i) => ({ a, bar: bars[i], s: document.getElementById(a.getAttribute("href").slice(1)) })).filter((x) => x.s);
  let docH = 1, maxY = 1, tops = [], drawn = 0, target = 0, rafR = 0;
  function measureRead() {
    docH = document.documentElement.scrollHeight; maxY = Math.max(1, docH - innerHeight);
    tops = parts.map(({ s }) => { const r = s.getBoundingClientRect(); return [r.top + scrollY, r.height]; });
    readScroll();
  }
  function readScroll() {
    const y = scrollY, f = Math.min(1, y / maxY);
    /* the pen sits a little below the middle of the screen, and reaches the bottom of the page as you do */
    target = Math.min(docH, y + innerHeight * (0.62 + 0.38 * f));
    const line = y + innerHeight * (0.5 + 0.5 * f);
    parts.forEach((x, i) => {
      const [top, h] = tops[i] || [0, 1];
      const p = Math.max(0, Math.min(1, (line - top) / Math.max(1, h)));
      x.a.style.setProperty("--p", p.toFixed(3));
      x.a.classList.toggle("done", p >= 0.995);
      if (x.bar) x.bar.style.setProperty("--p", p.toFixed(3));
    });
    if (!rafR) rafR = requestAnimationFrame(drawRule);
  }
  function drawRule() {
    rafR = 0;
    if (!ink) return;
    drawn += (target - drawn) * (reduce ? 1 : 0.12);
    if (Math.abs(target - drawn) < 0.5) drawn = target;
    ink.style.transform = `scaleY(${(drawn / docH).toFixed(4)})`;
    nib.style.transform = `translateY(${drawn.toFixed(1)}px)`;
    rule.classList.toggle("is-drawing", drawn !== target);
    if (drawn !== target) rafR = requestAnimationFrame(drawRule);
  }
  if (rule || parts.length) {
    addEventListener("scroll", readScroll, { passive: true });
    addEventListener("resize", measureRead);
    if ("ResizeObserver" in window) new ResizeObserver(measureRead).observe(document.body);
    measureRead();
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
