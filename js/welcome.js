/* welcome.js — the date on the notepad page. The doors are plain links; js/switch.js plays the transition. */
(() => {
  const d = document.getElementById("today");
  if (d) d.textContent = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", month: "long", day: "numeric", year: "numeric" }).format(new Date());
  const m = document.getElementById("doorMatrix");
  if (m && window.DotMatrix) window.DotMatrix(m, { cells: 8 }).show("121% TGT");
})();
