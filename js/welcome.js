/* welcome.js — the date on the notepad page, the sales door's display, and personal links.
   /welcome/?for=Shopify greets that company here and carries it on: the sales door opens
   /sales/?for=Shopify, and the name is kept for the session so the Sales toggle keeps it too.
   The doors are plain links; js/switch.js plays the transition. */
(() => {
  const clean = (v) => String(v || "").replace(/[^\p{L}\p{N} &.'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);
  let company = clean(new URLSearchParams(location.search).get("for"));
  try { if (company) sessionStorage.setItem("an.for", company); else company = clean(sessionStorage.getItem("an.for")); } catch {}
  const $ = (id) => document.getElementById(id);

  const d = $("today");
  if (d) d.textContent = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "long", day: "numeric", year: "numeric" }).format(new Date());

  if (company) {
    document.title = `Ali Nategh | Welcome, ${company}`;
    if ($("hello")) $("hello").textContent = `Hi, ${company} team.`;
    if ($("intro")) $("intro").textContent = "I'm Ali. I write software and I sell.";
    if ($("salesText")) $("salesText").textContent = `#1-ranked seller at 121% of monthly quota, looking for a BDR or SDR seat. The numbers, the cycle and the record, prepared for ${company}.`;
    const door = document.querySelector(".door-sales");
    if (door) door.href = "/sales/?for=" + encodeURIComponent(company);
  }

  /* the sales door's display: greets the company first, then settles on the headline number */
  const m = $("doorMatrix");
  if (m && window.DotMatrix) {
    const dm = window.DotMatrix(m, { cells: 10 });
    if (!company) dm.show("121% QUOTA");
    else {
      const hi = `HI ${company}`;
      const settle = () => setTimeout(() => dm.show("121% QUOTA"), hi.length <= 10 ? 2200 : 400);
      if (hi.length <= 10) { dm.show(hi); settle(); } else dm.marquee(hi, settle);
    }
  }
})();
