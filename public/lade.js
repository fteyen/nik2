// E3/L1 (Fabian 03.12.): eigene Datei, weil die Content-Security-Policy keine Skripte im HTML erlaubt
(function () {
  var h = document.documentElement, t = null, r = null;
  try { t = localStorage.getItem("niki.thema"); r = localStorage.getItem("niki.ruhig"); } catch (e) {}
  if (t !== "hell" && t !== "dunkel" && t !== "kontrast") t = matchMedia("(prefers-contrast: more)").matches ? "kontrast" : matchMedia("(prefers-color-scheme: dark)").matches ? "dunkel" : "hell";
  h.classList.add("laedt", "lade-" + t);
  setTimeout(function () { h.classList.add("lade-zeigen"); }, 300);
  if (t === "kontrast" || r === "an" || matchMedia("(prefers-reduced-motion: reduce)").matches) h.classList.add("lade-ruhig");
})();
