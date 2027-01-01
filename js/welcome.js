/* welcome.js — the date on the notepad page, the sales door's display, and personal links
   (/welcome/?for=Shopify carries the company on to the sales page). The doors are plain links;
   js/switch.js plays the transition. */
(() => {
  const clean = (v) => String(v || "").replace(/[^\p{L}\p{N} &.'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);
  const company = clean(new URLSearchParams(location.search).get("for"));
  const d = document.getElementById("today");
  if (d) d.textContent = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "long", day: "numeric", year: "numeric" }).format(new Date()) + (company ? ` · for the ${company} team` : "");
  if (company) {
    try { sessionStorage.setItem("an.for", company); } catch {}
    const door = document.querySelector(".door-sales");
    if (door) door.href = "/sales/?for=" + encodeURIComponent(company);
  }
  const m = document.getElementById("doorMatrix");
  if (m && window.DotMatrix) window.DotMatrix(m, { cells: 8 }).show("121% TGT");
})();
