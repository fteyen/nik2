// Retro-DOS (Darstellung „Kontrast“, Variante D2): Pixelbilder für das Spielfeld, nur aus SVG-Rechtecken.
// Vorlage: Projektdateien Vorschlaege/niki-dos-figuren-vorlage.html.

const GELB = "#ffff55";
const ROT = "#ff5555";
const TUERKIS = "#55ffff";
const GRUEN = "#55ff55";
const PINK = "#ff55ff";
const GRAU = "#777777";

/** Zeichnet ein Pixelbild (Zeilen aus Buchstaben, „.“ = leer) als Rechtecke an (x, y) in der Größe g. */
export function pix(zeilen: string[], x: number, y: number, farben: Record<string, string>, g = 32): string {
  const s = g / zeilen.length;
  let r = "";
  zeilen.forEach((z, j) =>
    [...z].forEach((c, i) => {
      if (c !== ".") r += `<rect x="${(x + i * s).toFixed(2)}" y="${(y + j * s).toFixed(2)}" width="${(s + 0.05).toFixed(2)}" height="${(s + 0.05).toFixed(2)}" fill="${farben[c]}"/>`;
    }),
  );
  return r;
}

export const SP = {
  rad: ["....cc....", ".c.cccc.c.", "..cccccc..", ".ccc..ccc.", "ccc....ccc", "ccc....ccc", ".ccc..ccc.", "..cccccc..", ".c.cccc.c.", "....cc...."],
  fahne: [".g........", ".gggggg...", ".ggggggggg", ".gggggg...", ".g........", ".g........", ".g........", ".g........", "ggg.......", "ggg......."],
  raute: ["....pp....", "...pppp...", "..pppppp..", ".pppppppp.", "pppp..pppp", "pppp..pppp", ".pppppppp.", "..pppppp..", "...pppp...", "....pp...."],
};

// Figuren mit Blick nach Osten: c Körper, d dunkel (Ketten), h Glanz, w Sichtfenster, k Augen, y Nase, x Erkennungszeichen
const BOX = ["dddddddd...", ".cccccccc..", ".chhccwwc..", ".cccccwkc..", ".cccccwwcy.", ".cccccwwcyy", ".cccccwwcy.", ".cccccwkc..", ".cccccwwc..", ".cccccccc..", "dddddddd..."];
const RUND = ["...dddd....", "..cccccc...", ".chhccwwc..", ".cccccwkc..", "ccccccwwcy.", "ccccccwwcyy", "ccccccwwcy.", ".cccccwkc..", ".cccccwwc..", "..cccccc...", "...dddd...."];
const setze = (zeilen: string[], liste: [number, number, string][]) => {
  const r = zeilen.map((z) => [...z]);
  for (const [y, x, c] of liste) r[y][x] = c;
  return r.map((z) => z.join(""));
};
/** in der Reihenfolge von FIGUREN in view.ts */
const FIGS: { c: string; d: string; px: string[]; x?: string }[] = [
  { c: "#5555ff", d: "#0000aa", px: BOX },
  { c: "#55ffff", d: "#00aaaa", px: setze(RUND, [[4, 3, "x"], [5, 2, "x"], [5, 3, "x"], [5, 4, "x"], [6, 3, "x"]]), x: GELB },
  { c: "#ff5555", d: "#aa0000", px: setze(BOX, [[4, 1, "x"], [4, 2, "x"], [4, 3, "x"], [4, 4, "x"], [6, 1, "x"], [6, 2, "x"], [6, 3, "x"], [6, 4, "x"]]), x: "#ffffff" },
  { c: "#ffaa00", d: "#aa5500", px: setze(RUND, [[0, 5, "c"], [0, 6, "c"], [1, 7, "c"], [10, 5, "c"], [10, 6, "c"], [9, 7, "c"], [3, 10, "d"], [7, 10, "d"]]) },
  { c: "#aa55ff", d: "#5500aa", px: setze(RUND, [[4, 3, "x"], [5, 2, "x"], [5, 3, "y"], [5, 4, "x"], [6, 3, "x"]]), x: "#ffffff" },
  { c: "#ff55aa", d: "#aa0055", px: setze(BOX, [[4, 2, "x"], [4, 4, "x"], [5, 2, "x"], [5, 3, "x"], [5, 4, "x"], [6, 3, "x"]]), x: "#ffffff" },
];
/** Figur nr als Pixelbild, Mitte im Ursprung (32 × 32, Blick nach Osten) */
export function dosFigur(nr: number): string {
  const f = FIGS[nr] ?? FIGS[0];
  return pix(f.px, -16, -16, { c: f.c, d: f.d, h: "#ffffff", w: "#ffffff", k: "#000", y: GELB, x: f.x ?? GELB }, 32);
}
/** Mauer: ganzes Feld rot, Ziegel mit schwarzen Fugen in vier versetzten Reihen */
export function dosMauer(x: number, y: number, z = 40): string {
  let r = `<rect x="${x}" y="${y}" width="${z}" height="${z}" fill="${ROT}"/>`;
  for (let j = 0; j < 4; j++) {
    const yy = y + j * 10;
    r += `<rect x="${x}" y="${yy + 9}" width="${z}" height="1.6" fill="#000"/>`;
    for (let i = j % 2 ? 0 : 10; i < z; i += 20) r += `<rect x="${x + i}" y="${yy}" width="1.6" height="10" fill="#000"/>`;
  }
  return r;
}
/** Zahnrad: türkis, Zahl weiß unten rechts auf schwarzem Kästchen */
export function dosZahnrad(x: number, y: number, n: number, ohneZahl = false, gold = false): string {
  return pix(SP.rad, x + 3, y + 3, { c: gold ? GELB : TUERKIS }, 26) + (ohneZahl ? "" : dosZahl(x, y, n));
}
export function dosZahl(x: number, y: number, n: number): string {
  return `<rect x="${x + 26}" y="${y + 25}" width="13" height="14" fill="#000"/><text x="${x + 32.5}" y="${y + 32}" class="dos-zahl" fill="#ffffff">${n}</text>`;
}
/** Ziel: grüne Pixel-Fahne */
export function dosFahne(x: number, y: number): string {
  return pix(SP.fahne, x + 6, y + 6, { g: GRUEN }, 28);
}
/** Wegpunkt als Pixel-Raute in drei Zuständen (CSS blendet ein: .rt offen, .gr erreicht, .off nach Anprall) */
export function dosWegpunkt(x: number, y: number, g = 28): string {
  const o = (40 - g) / 2;
  const k = g / 28;
  const haken = `<path d="M${x + o + 8 * k} ${y + o + 14 * k}h${3 * k}v${3 * k}h${3 * k}v-${3 * k}h${3 * k}v-${3 * k}h${3 * k}" stroke="#000" stroke-width="${3 * k}" fill="none"/>`;
  const kreuz = `<path d="M${x + o + 9 * k} ${y + o + 9 * k}l${10 * k} ${10 * k}M${x + o + 19 * k} ${y + o + 9 * k}l-${10 * k} ${10 * k}" stroke="#000" stroke-width="${3 * k}"/>`;
  return `<g class="rt">${pix(SP.raute, x + o, y + o, { p: PINK }, g)}</g><g class="off">${pix(SP.raute, x + o, y + o, { p: GRAU }, g)}${kreuz}</g><g class="gr">${pix(SP.raute, x + o, y + o, { p: GRUEN }, g)}${haken}</g>`;
}
/** Muster für markierte Felder: dunkelgrünes 2-px-Raster; rotes Schachbrett für ungültige Klicks (gesperrtes Spielfeld) */
export const DOS_DEFS = `<pattern id="raster-d2" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#003d1a"/><rect width="2" height="2" fill="#00aa00"/></pattern><pattern id="raster-rot" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#000"/><rect width="2" height="2" fill="#ff5555"/><rect x="2" y="2" width="2" height="2" fill="#ff5555"/></pattern>`;
/** Löschen-Werkzeug: weißes Pixel-X */
const KREUZ = ["ww......ww", "www....www", ".www..www.", "..wwwwww..", "...wwww...", "...wwww...", "..wwwwww..", ".www..www.", "www....www", "ww......ww"];
/** Werkzeug-Knopf (S1): das Pixelbild, das auf dem Feld landet, 32 × 32 */
export function dosWerkzeug(art: string, figur: number): string {
  const innen: Record<string, () => string> = {
    niki: () => `<g transform="translate(20 20)">${dosFigur(figur)}</g>`,
    mauer: () => dosMauer(0, 0),
    scheibe: () => pix(SP.rad, 3, 3, { c: TUERKIS }, 34),
    loeschen: () => pix(KREUZ, 6, 6, { w: "#ffffff" }, 28),
    ziel: () => pix(SP.fahne, 4, 4, { g: GRUEN }, 32),
    markieren: () => `<defs>${DOS_DEFS}</defs><rect x="4" y="4" width="32" height="32" fill="url(#raster-d2)"/>`,
    wegpunkt: () => pix(SP.raute, 4, 4, { p: PINK }, 32),
  };
  return `<svg viewBox="0 0 40 40" width="32" height="32" shape-rendering="crispEdges" aria-hidden="true">${innen[art]?.() ?? ""}</svg>`;
}
