// Erzeugt src/dosFarben.css: alle Farbregeln des Dunkelmodus noch einmal für die Darstellung „Kontrast“ (html.dos),
// mit den Farben der DOS-Palette. Größen und Abstände bleiben so wie im Dunkelmodus, weil nur Farbangaben übernommen werden.
// Aufruf: npm run dosfarben
// ACHTUNG (24.12.2026): Nicht einfach neu ausführen. Seit dem letzten Lauf sind viele DOS-Farben von Hand gestaltet (html.dos in
// style.css und dos.css: Tipp-Kasten, Plus/Minus, zuletzt geöffnetes Level). Die erzeugten Regeln sind stärker und würden sie
// überstimmen. Neue DOS-Farben deshalb als html.dos-Regel schreiben.
import { readFileSync, writeFileSync } from "node:fs";

/** Dunkel-Farbe → DOS-Farbe (Hintergrund #000033, Flächen #00004a, Ränder #3a3a9a / #aaaaaa, Text #fff / #aaa, Auswahl #ffff55) */
const FARBEN = {
  // Hintergründe
  "#232c40": "#000033", "#1b2333": "#000033", "#1a2131": "#000033", "#0f1626": "#000033", "#11182a": "#000033", "#1b2234": "#000033", "#0b1530": "#000033",
  // Flächen
  "#2c3750": "#00004a", "#252e44": "#00004a", "#2a3142": "#00004a", "#34405c": "#00004a", "#2f3b56": "#00004a", "#33405a": "#00004a", "#323f5c": "#00004a",
  "#32405c": "#00004a", "#24344f": "#00004a", "#233d33": "#00004a", "#43262e": "#00004a", "#3f3524": "#00004a", "#3a3220": "#00004a", "#4a2326": "#00004a",
  // gewählte Zeilen und Reiter
  "#3a4764": "#0000aa", "#3a4560": "#0000aa", "#3d6fb8": "#0000aa", "#335f9f": "#0000aa",
  // Ränder
  // einheitliche Linienfarbe (Fabian 02.11.): Dunkel #7886a8 → DOS #5555ff
  "#7886a8": "#5555ff",
  "#3d4a66": "#3a3a9a", "#4a5674": "#3a3a9a", "#4a5675": "#3a3a9a", "#46526e": "#3a3a9a",
  "#56658a": "#aaaaaa", "#5a6b92": "#aaaaaa", "#6a7590": "#aaaaaa", "#2b5390": "#5555ff",
  // Text
  "#eef2fa": "#ffffff", "#e6eaf2": "#ffffff", "#e6ebf5": "#ffffff", "#d6deec": "#ffffff", "#cfe0ff": "#ffffff",
  "#b4bfd4": "#aaaaaa", "#a7b1c4": "#aaaaaa", "#b8c2d6": "#aaaaaa", "#8a93a3": "#aaaaaa",
  // Akzente
  "#8fb6ff": "#ffff55", "#5a95ff": "#5555ff", "#3a7bf0": "#5555ff", "#5d8fe6": "#5555ff",
  "#8fb0d4": "#55ffff", "#9dbbe0": "#55ffff", "#b3c8e6": "#55ffff", "#bcd6ff": "#55ffff", "#7fb0ff": "#55ffff",
  // Meldungen
  "#9be3b0": "#55ff55", "#4caf6a": "#55ff55", "#6fd486": "#55ff55", "#86d486": "#55ff55",
  "#ffb3ab": "#ff5555", "#ffb3ad": "#ff5555", "#ff8a80": "#ff5555", "#7a2b2b": "#aa0000",
  "#ffd38a": "#ffff55", "#f0ad4e": "#ffff55", "#e8b030": "#ffff55", "#ffe7a6": "#ffff55", "#f5c27a": "#ffff55", "#6b5a1e": "#aa5500",
  "#d3a6dd": "#ff55ff",
  // Spielfeld-Rahmen
  "#a32b2b": "#00aaaa", "#c4504f": "#55ffff",
};
const HEX = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g;

const quelle = readFileSync(new URL("../src/style.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Teilt eine Selektorliste an den Kommas der obersten Ebene (nicht in :is(…) oder :not(…)). */
function teileOben(liste) {
  const teile = [];
  let tiefe = 0;
  let start = 0;
  for (let i = 0; i < liste.length; i++) {
    if (liste[i] === "(") tiefe++;
    else if (liste[i] === ")") tiefe--;
    else if (liste[i] === "," && tiefe === 0) {
      teile.push(liste.slice(start, i));
      start = i + 1;
    }
  }
  return [...teile, liste.slice(start)];
}

/** Zerlegt CSS in Regeln; @media-Blöcke werden rekursiv verarbeitet. */
function verarbeite(css) {
  let aus = "";
  let i = 0;
  while (i < css.length) {
    const auf = css.indexOf("{", i);
    if (auf < 0) break;
    const kopf = css.slice(i, auf).trim();
    // passende schließende Klammer suchen
    let tiefe = 1;
    let j = auf + 1;
    while (j < css.length && tiefe) {
      if (css[j] === "{") tiefe++;
      else if (css[j] === "}") tiefe--;
      j++;
    }
    const inhalt = css.slice(auf + 1, j - 1);
    i = j;
    if (kopf.startsWith("@media") || kopf.startsWith("@supports")) {
      const innen = verarbeite(inhalt);
      if (innen) aus += `${kopf} {\n${innen}}\n`;
      continue;
    }
    if (kopf.startsWith("@")) continue; // @keyframes u. a.
    const selektoren = teileOben(kopf)
      .map((t) => t.trim())
      .filter((t) => t.includes('[data-thema="dunkel"]') && !t.includes("html.kontrast"))
      .map((t) => t.replaceAll('[data-thema="dunkel"]', '[data-thema="dunkel"].dos'));
    if (!selektoren.length) continue;
    const angaben = inhalt
      .split(";")
      .map((a) => a.trim())
      .filter(Boolean)
      .filter((a) => (a.match(HEX) ?? []).some((h) => FARBEN[h.toLowerCase()]))
      .map((a) => a.replace(HEX, (h) => FARBEN[h.toLowerCase()] ?? h));
    if (!angaben.length) continue;
    aus += `${selektoren.join(", ")} { ${angaben.join("; ")}; }\n`;
  }
  return aus;
}

writeFileSync(
  new URL("../src/dosFarben.css", import.meta.url),
  `/* Automatisch erzeugt mit „npm run dosfarben“ aus den Dunkel-Regeln in style.css: nicht von Hand ändern. */\n${verarbeite(quelle)}`,
);
console.log("src/dosFarben.css geschrieben.");
