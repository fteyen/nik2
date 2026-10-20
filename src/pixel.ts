// Pixel-Symbole (12 × 12) für die Werkzeuge, in genau den Farben und Formen des Spielfelds (Entwurf „Setzen, Variante B“).
import { FIGUREN, palette } from "./view";

const PX: Record<string, string[]> = {
  figur: ["..TtTtTtT...", "..TTTTTTT...", ".ooooooooo..", ".ohhbbWWWo..", ".obbbbWEWoY.", ".obbbbWWWoYY", ".obbbbWWWoYY", ".obbbbWEWoY.", ".oBBBBWWWo..", ".ooooooooo..", "..TTTTTTT...", "..TtTtTtT..."],
  mauer: ["oooooooooooo", "o11111-2222o", "o11111-2222o", "o----------o", "o33-44444-5o", "o33-44444-5o", "o----------o", "o66666-1111o", "o66666-1111o", "o----------o", "o22-55555-4o", "oooooooooooo"],
  zahnrad: ["....oooo....", ".oo.offo.oo.", ".ofoffffofo.", ".offffffffo.", "offfnnnnfffo", "offfnwnnfffo", "offfnwnnfffo", "offfnnnnfffo", ".offffffffo.", ".ofoffffofo.", ".oo.offo.oo.", "....oooo...."],
  radierer: ["............", ".......oo...", "......ohho..", ".....ohhffo.", "....ooffffo.", "...owwoffo..", "..owwwgoo...", ".owwwggo....", ".owwggo.....", "..oggo..f.f.", "...oo.......", "............"],
  ziel: [".zzzzzzzzzz.", "zzzzoooozzzz", "zzzowhrrozzz", "zzohrrrrdozz", "zzorrrrrdozz", "zzzorrddozzz", "zzzzoooozzzz", "zzzzzgGzzzzz", "zzzzzgGzzzzz", "zzzzzgGzzzzz", "zzzzssssszzz", ".zzzzzzzzzz."],
  wegpunkt: ["............", "....rrrr....", "..rRRRRRRr..", "..RRwwRRRR..", ".rRwwRRRRRr.", ".rRRRRRRRRr.", ".rRRRRRRRdr.", ".rRRRRRRddr.", "..RRRRRddR..", "..rRdddddr..", "....rrrr....", "............"],
  markieren: ["kkkkkkkkkkkk", "kmmmmmmmmmmk", "kmmmmmmmmmmk", "kmmmmmmmmmmk", "kmmmmmmmmcck", "kmmmmmmmccmk", "kmccmmmccmmk", "kmmccmccmmmk", "kmmmcccmmmmk", "kmmmmcmmmmmk", "kmmmmmmmmmmk", "kkkkkkkkkkkk"],
};
const RUND = ["...TtTtT....", "...ooooo....", "..ohhbbbo...", ".ohbbbbWWWo.", ".obbbbbWEWo.", ".obbbbbWWWoY", ".obbbbbWWWoY", ".obbbbbWEWo.", ".oBBBBBWWWo.", "..oBBBBBo...", "...ooooo....", "...TtTtT...."];

function mische(a: string, b: string, p: number): string {
  const h = (x: string) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [A, B] = [h(a), h(b)];
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * p).toString(16).padStart(2, "0")).join("")}`;
}

/** Bitmap der Figur mit ihrem Erkennungszeichen (Antenne, Streifen, Ohren, Blüte, Herz). */
function figurZeilen(nr: number): string[] {
  const f = FIGUREN[nr] ?? FIGUREN[0];
  const r = (f.form === "rund" ? RUND : PX.figur).map((z) => z.split(""));
  const setze = (i: number, j: number, c: string) => (r[j][i] = c);
  if (f.extra === "antenne") [[3, 5, "A"], [4, 5, "A"], [3, 6, "A"], [4, 6, "A"], [2, 5, "h"], [2, 6, "h"]].forEach(([i, j, c]) => setze(i as number, j as number, c as string));
  if (f.extra === "streifen") for (let i = 2; i <= 5; i++) { setze(i, 4, "S"); setze(i, 7, "S"); }
  if (f.extra === "katze") {
    r[0] = "..o..TtTt...".split("");
    r[1] = "..obooooo...".split("");
    r[10] = "..obooooo...".split("");
    r[11] = "..o..TtTt...".split("");
  }
  if (f.extra === "bluete") [[4, 4, "S"], [3, 5, "S"], [4, 5, "F"], [5, 5, "S"], [3, 6, "S"], [4, 6, "F"], [5, 6, "S"], [4, 7, "S"]].forEach(([i, j, c]) => setze(i as number, j as number, c as string));
  if (f.extra === "herz") { [[2, 4], [4, 4], [2, 5], [3, 5], [4, 5], [3, 6], [3, 4]].forEach(([i, j]) => setze(i, j, "S")); setze(3, 4, "b"); }
  return r.map((z) => z.join(""));
}

/** SVG eines Werkzeugs als Pixelbild; figur: Nummer der gewählten Figur. */
export function pixelSymbol(name: string, dunkel: boolean, figur = 0, groesse = 22): string {
  const t = palette(dunkel);
  const gitter = dunkel ? "#56658a" : "#8a909a";
  let zeilen: string[];
  let farbe: Record<string, string>;
  if (name === "figur") {
    const f = FIGUREN[figur] ?? FIGUREN[0];
    const [c0, c1] = figur === 0 ? t.koerper : [f.c0, f.c1];
    zeilen = figurZeilen(figur);
    farbe = { T: "#2b3340", t: "#8a93a3", o: f.linie, h: mische(c0, "#ffffff", 0.35), b: c0, B: c1, W: "#ffffff", E: f.linie, Y: "#ffcc00", A: "#ffe14d", S: "#ffffff", F: "#ffd23f" };
  } else {
    zeilen = PX[name];
    if (!zeilen) return "";
    farbe =
      name === "mauer" ? Object.fromEntries([["o", t.mauerRand], ["-", t.fuge], ...t.ziegel.map((z, i) => [String(i + 1), z])])
      : name === "zahnrad" ? { o: t.muenzRand, f: t.muenze[0], n: t.nabe, w: "#ffffff" }
      : name === "radierer" ? { o: "#7a1d12", h: "#ff8a79", f: "#e8705d", w: "#ffffff", g: "#c9d0dc" }
      : name === "ziel" ? { z: t.ziel, o: "#9b1515", w: "#ffffff", h: "#ff8a8a", r: "#ff6b6b", d: "#c41e1e", g: "#6b7280", G: "#4b5260", s: mische(t.ziel, "#000000", 0.12) }
      : name === "wegpunkt" ? { r: mische("#e23b3b", dunkel ? "#000000" : "#ffffff", 0.45), R: "#e23b3b", d: "#9b1515", w: "#ffffff" }
      : { k: gitter, m: t.markiert, c: "#2e9e4f" };
  }
  let s = "";
  zeilen.forEach((zeile, j) => {
    for (let i = 0; i < 12; i++) {
      const ch = zeile[i];
      if (!ch || ch === ".") continue;
      let c = farbe[ch];
      if (!c) continue;
      // Ziegel: obere Pixelreihe heller (Glanzstreifen); Zahnrad: Verlauf von hell oben links nach dunkel
      if (name === "mauer" && /\d/.test(ch) && /[o-]/.test(zeilen[j - 1]?.[i] ?? "")) c = mische(c, "#ffffff", 0.22);
      if (name === "zahnrad" && ch === "f") c = mische(t.muenze[0], t.muenze[1], Math.min(1, Math.max(0, (i + j - 4) / 16)));
      s += `<rect x="${i}" y="${j}" width="1.05" height="1.05" fill="${c}"/>`;
    }
  });
  return `<svg class="pixel-sym" viewBox="0 0 12 12" width="${groesse}" height="${groesse}" shape-rendering="crispEdges" aria-hidden="true">${s}</svg>`;
}

/** Werkzeugfarben (Akzent) [hell, dunkel]; die Figur nutzt ihre eigene Farbe. */
export const WERKZEUG_FARBE: Record<string, [string, string]> = {
  mauer: ["#c8553d", "#e07a62"], scheibe: ["#3a7bf0", "#6c9cf5"], loeschen: ["#e8705d", "#f08a79"], ziel: ["#2e9e4f", "#4cc06c"], markieren: ["#f2a33a", "#ffbf66"], wegpunkt: ["#e23b3b", "#ff6b6b"],
};
export function werkzeugFarbe(werkzeug: string, dunkel: boolean, figur = 0): string {
  if (werkzeug === "niki") return (FIGUREN[figur] ?? FIGUREN[0]).c0;
  return (WERKZEUG_FARBE[werkzeug] ?? ["#2f6fd6", "#8fb6ff"])[dunkel ? 1 : 0];
}
/** Werkzeug (value der Radios) → Pixel-Symbol */
export const WERKZEUG_SYMBOL: Record<string, string> = { niki: "figur", mauer: "mauer", scheibe: "zahnrad", loeschen: "radierer", ziel: "ziel", markieren: "markieren", wegpunkt: "wegpunkt" };
