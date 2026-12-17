// Zeichnet die Welt als SVG im Stil „Klassisch klar“, leicht modernisiert: weißer Grund,
// Farben des Originals, weicher und plastischer gezeichnet.
import { Funkenschweif } from "./funken";
import { GROESSE, nachbar, type Welt } from "./world";
import { DOS_DEFS, dosFahne, dosFigur, dosMauer, dosWegpunkt, dosZahl, dosZahnrad } from "./dosPixel";
import { kachel, led, schein, scheinMauer, scheinUnterNiki, scheinZahnrad, setzeLedFarbe, type WegpunktZustand } from "./wegpunkte";

const ZELLE = 40;
const RAND = 20;
const NS = "http://www.w3.org/2000/svg";
const BREITE = GROESSE * ZELLE + 2 * RAND;

function el(tag: string, attrs: Record<string, string | number> = {}, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Fügt SVG-Markup als Kinder ein (nur für eigene, feste Grafiken). */
function svgTeil(markup: string): SVGElement {
  const g = el("g");
  g.innerHTML = markup;
  return g;
}

/** Farben je Modus; Boden, Raster und Rahmen kommen aus CSS-Variablen (style.css). */
const HELL = {
  dunkel: false,
  /** Lichteffekte (Glanz, Glühen, Scheinwerfer); im DOS-Stil aus */
  leuchten: false,
  koerper: ["#3a7bf0", "#1a52c4"],
  muenze: ["#5b97ff", "#1d58c9"],
  muenzRand: "#173f86",
  nabe: "#123b8c",
  hinterrad: "#8fb3f5",
  fuge: "#f1e2d6",
  ziegel: ["#c0392b", "#b23226", "#cc4433", "#a8322a", "#d0533f", "#b5462f"],
  mauerRand: "#8e2219",
  ziel: "#fdecea",
  zielErreicht: "#d9f5dd",
  markiert: "#dff3e2",
  startpfeil: "#1f5fd6",
  schatten: "#5a1010",
};
const DUNKEL: typeof HELL = {
  dunkel: true,
  leuchten: true,
  koerper: ["#5a95ff", "#2a63e0"],
  muenze: ["#8fbcff", "#2f6ff0"],
  muenzRand: "#a9ccff",
  nabe: "#1e4fb8",
  hinterrad: "#4a6fb8",
  fuge: "#3b3346",
  ziegel: ["#b0443a", "#a23a31", "#bb4d40", "#99372f", "#c25a47", "#a64a35"],
  mauerRand: "#5c1f1a",
  ziel: "#5a3a52",
  zielErreicht: "#2f5a43",
  markiert: "#2f5a48",
  startpfeil: "#9cc2ff",
  schatten: "#0b1020",
};
/** Kontrast (Retro-DOS „Schwarze Eingabe“): wie dunkel, aber volle Farben ohne Verläufe */
const KONTRAST: typeof HELL = {
  ...DUNKEL,
  koerper: ["#ffffff", "#ffffff"],
  muenze: ["#55ffff", "#55ffff"],
  muenzRand: "#55ffff",
  nabe: "#000000",
  hinterrad: "#55ffff",
  fuge: "#ff5555",
  ziegel: ["#ff5555"],
  mauerRand: "#ff5555",
  ziel: "#000000",
  zielErreicht: "#003300",
  markiert: "#333333",
  startpfeil: "#aaaaaa",
  schatten: "#000000",
};
/** Kontrast seit 25.10.2026: Formen wie dunkel, Farben aus der DOS-Palette, ohne Leuchten */
const DOS: typeof HELL = {
  ...DUNKEL,
  leuchten: false,
  koerper: ["#5555ff", "#5555ff"],
  muenze: ["#55ffff", "#55ffff"],
  muenzRand: "#ffffff",
  nabe: "#00aaaa",
  hinterrad: "#00aaaa",
  fuge: "#ff5555",
  ziegel: ["#aa0000"],
  mauerRand: "#ff5555",
  ziel: "#550000",
  zielErreicht: "#005500",
  markiert: "#00aa00",
  startpfeil: "#aaaaaa",
  schatten: "#000000",
};
let farben = HELL;
/** Darstellung „Kontrast“ (Retro-DOS): Spielfeld als einfache Pixelgrafik in den DOS-Farben */
const retro = () => farben === KONTRAST;
/** Retro-DOS-Wegpunkt (D2): Pixel-Raute; unter Niki nur die Ecken des Felds, liegt ein Zahnrad darauf, kleiner in der Ecke. */
function dosWp(a: number, b: number, unterNiki: boolean, belegt = false): string {
  if (unterNiki) {
    const ecken = (f: string) => `<path d="M${a + 2} ${b + 10}V${b + 2}H${a + 10}M${a + 30} ${b + 2}H${a + 38}V${b + 10}M${a + 38} ${b + 30}V${b + 38}H${a + 30}M${a + 10} ${b + 38}H${a + 2}V${b + 30}" fill="none" stroke="${f}" stroke-width="3"/>`;
    return `<g class="rt">${ecken("#ff55ff")}</g><g class="off">${ecken("#777777")}</g><g class="gr">${ecken("#55ff55")}</g>`;
  }
  return belegt ? `<g transform="translate(${a - 6} ${b - 6}) scale(.5)">${dosWegpunkt(0, 0)}</g>` : dosWegpunkt(a, b);
}
/** Spielfeldfarben für hell oder dunkel (z. B. für die Pixel-Symbole der Werkzeuge). */
export function palette(dunkel: boolean): typeof HELL {
  return dunkel ? DUNKEL : HELL;
}

function defs(): string {
  const f = farben;
  return `${retro() ? DOS_DEFS : ""}${koerperVerlauf()}
<filter id="funkenGlut" filterUnits="userSpaceOnUse" x="0" y="0" width="${BREITE}" height="${BREITE}"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<radialGradient id="gMuenze" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${f.muenze[0]}"/><stop offset="1" stop-color="${f.muenze[1]}"/></radialGradient>
${[[0, 0, 1, 0], [0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0]].map(([x1, y1, x2, y2], r) => `<linearGradient id="mauerLicht${r}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#fff1a8" stop-opacity=".55"/><stop offset=".2" stop-color="#ffe680" stop-opacity="0"/></linearGradient>`).join("")}
<radialGradient id="gMuenzeGold" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${GOLD[f.dunkel ? 1 : 0].hi}"/><stop offset="1" stop-color="${GOLD[f.dunkel ? 1 : 0].lo}"/></radialGradient>
<radialGradient id="gNadel" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="${f === DOS ? "#ff5555" : "#ff6b6b"}"/><stop offset="1" stop-color="${f === DOS ? "#ff5555" : "#c41e1e"}"/></radialGradient>
<radialGradient id="gNadelGruen" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#7be08b"/><stop offset="1" stop-color="#1f8f3a"/></radialGradient>
<radialGradient id="gLicht" cx="0" cy=".5" r="1" fx="0" fy=".5"><stop offset="0" stop-color="#fff3b0" stop-opacity=".55"/><stop offset=".6" stop-color="#ffe680" stop-opacity=".18"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
${[[0, 0, 1, 0], [0, 0, 0, 1], [1, 0, 0, 0], [0, 1, 0, 0]].map(([x1, y1, x2, y2], r) => `<linearGradient id="zahnradLicht${r}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#fff1a8" stop-opacity=".7"/><stop offset=".22" stop-color="#fff1a8" stop-opacity=".45"/><stop offset=".42" stop-color="#ffe680" stop-opacity="0"/></linearGradient>`).join("")}
<filter id="leuchten" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="schatten" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="3" stdDeviation="4" flood-color="${f.schatten}" flood-opacity="${f.dunkel ? ".45" : ".18"}"/></filter>`;
}

/** Niki mit Blick nach Osten; gedreht wird die umgebende Gruppe. */
/** Die sechs Figuren zur Auswahl; alle schauen nach Osten und bewegen sich gleich. */
export const FIGUREN = [
  { name: "Niki", form: "box", c0: "#3a7bf0", c1: "#1a52c4", linie: "#0f2f6e", extra: "" },
  { name: "Nova", form: "rund", c0: "#2cc4c0", c1: "#0f8a8f", linie: "#0b4f52", extra: "antenne" },
  { name: "Flitz", form: "box", c0: "#ff6a55", c1: "#c9302a", linie: "#6e1712", extra: "streifen" },
  { name: "Mimi", form: "rund", c0: "#ffab4d", c1: "#e07a12", linie: "#7a3d05", extra: "katze" },
  { name: "Lilly", form: "rund", c0: "#b48cf0", c1: "#7c4fd0", linie: "#3d2275", extra: "bluete" },
  { name: "Rosi", form: "box", c0: "#ff8cc0", c1: "#d9488a", linie: "#7a1d48", extra: "herz" },
] as const;
let figurNr = 0;

/** Zeichnung der gewählten Figur (Blick nach Osten); verlauf: ID des Körperverlaufs. */
export function figurMarkup(nr = figurNr, verlauf = "gKoerper"): string {
  if (retro()) {
    return `<path class="scheinwerfer" d="M18 -6 L92 -38 Q104 0 92 38 L18 6 Z" fill="url(#gLicht)"/>
<g class="niki-blinken"><g class="niki-atmen"><g class="niki-koerper" shape-rendering="crispEdges">${dosFigur(nr)}</g>
  <g class="niki-augen"></g><g class="niki-schlaf"></g><g class="niki-lachen"></g>
  <g class="niki-schaden"><path d="M-10 -8l5 5-3 3 5 5" fill="none" stroke="#000" stroke-width="2"/></g>
</g></g>`;
  }
  const f = FIGUREN[nr] ?? FIGUREN[0];
  const l = f.linie;
  const rund = f.form === "rund";
  const ketten = rund
    ? `<ellipse cx="-2" cy="-16.5" rx="7" ry="3.2" fill="#2b3340"/><ellipse cx="-2" cy="16.5" rx="7" ry="3.2" fill="#2b3340"/>`
    : `<rect x="-13" y="-19" width="22" height="6" rx="3" fill="#2b3340"/><rect x="-13" y="13" width="22" height="6" rx="3" fill="#2b3340"/>
       <path d="M-12 -16H8M-12 16H8" stroke="#8a93a3" stroke-width="4" stroke-dasharray="2 3"/>`;
  const ohren = f.extra === "katze" ? `<path d="M0 -14 L-4 -22 L-9 -13 Z M0 14 L-4 22 L-9 13 Z" fill="url(#${verlauf})" stroke="${l}" stroke-width="1.6" stroke-linejoin="round"/>` : "";
  const form = rund ? `<circle cx="-1" r="16.5"` : `<rect x="-16" y="-15" width="29" height="30" rx="8"`;
  const koerper = `${form} fill="url(#${verlauf})" stroke="${l}" stroke-width="2"/>`;
  const umriss = `${form} class="niki-umriss" fill="none" stroke="${l}" stroke-width="2"/>`;
  const bluete = [0, 72, 144, 216, 288].map((w) => `<circle cx="${(-7 + 4 * Math.cos((w * Math.PI) / 180)).toFixed(2)}" cy="${(4 * Math.sin((w * Math.PI) / 180)).toFixed(2)}" r="3" fill="#fff" opacity=".9"/>`).join("");
  const extra: Record<string, string> = {
    "": "",
    antenne: `<circle cx="-7" r="5.5" fill="#fff" opacity=".35"/><circle cx="-7" r="3.5" fill="#ffe14d" stroke="${l}" stroke-width="1.2"/>`,
    streifen: `<rect x="-15" y="-6" width="16" height="3.2" rx="1.6" fill="#fff" opacity=".85"/><rect x="-15" y="2.8" width="16" height="3.2" rx="1.6" fill="#fff" opacity=".85"/>`,
    katze: "",
    bluete: `${bluete}<circle cx="-7" r="2.4" fill="#ffd23f"/>`,
    herz: `<path d="M0 3 C-6 -2 -5 -8 -1 -6 C0 -5.5 0 -5 0 -4.5 C0 -5 0 -5.5 1 -6 C5 -8 6 -2 0 3Z" transform="translate(-7 1) rotate(90) scale(1.1)" fill="#fff" opacity=".9"/>`,
  };
  const wimpern = f.extra === "bluete" || f.extra === "herz"
    ? `<path d="M10.5 -7.5 l3 -2.2 M10.5 -4 l3.2 -.6 M10.5 7.5 l3 2.2 M10.5 4 l3.2 .6" stroke="${l}" stroke-width="1.1" stroke-linecap="round"/>` : "";
  const schnurrhaare = f.extra === "katze" ? `<path d="M14 -4 L21 -7 M14 4 L21 7 M14 0 L22 0" stroke="${l}" stroke-width="1" opacity=".7"/>` : "";
  return `<path class="scheinwerfer" d="M18 -6 L92 -38 Q104 0 92 38 L18 6 Z" fill="url(#gLicht)"/>
<g class="niki-blinken"><g class="niki-atmen">
  <g class="niki-koerper">
    <ellipse cx="1" cy="3" rx="18" ry="17" fill="${l}" opacity=".13"/>
    ${ketten}${ohren}${koerper}
    <rect x="-12" y="-11" width="9" height="3.5" rx="1.7" fill="#fff" opacity=".35"/>
    ${extra[f.extra]}
  </g>
  ${umriss}
  <rect x="2" y="-11" width="9" height="22" rx="3.5" fill="#fff"/>
  <g class="niki-augen"><circle cx="8" cy="-5" r="2.8" fill="${l}"/><circle cx="8" cy="5" r="2.8" fill="${l}"/></g>
  ${wimpern}
  <path class="niki-schlaf" d="M8 -7.5V-2.5M8 2.5V7.5" stroke="${l}" stroke-width="2.2" stroke-linecap="round"/>
  <g class="niki-lachen" stroke="${l}" stroke-width="2.2" fill="none" stroke-linecap="round"><path d="M6 -8.5Q11 -5 6 -1.5"/><path d="M6 1.5Q11 5 6 8.5"/></g>
  <path d="M14 -7 L22 0 L14 7 Z" fill="#ffcc00" stroke="${l}" stroke-width="1.5" stroke-linejoin="round"/>
  ${schnurrhaare}
  <g class="niki-schaden">
    <path d="M-13 -9l5 4-3 3 6 5" fill="none" stroke="${l}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="-6" cy="8" rx="4" ry="2.6" fill="${l}" opacity=".55"/>
    <ellipse cx="-11" cy="1" rx="2.2" ry="1.6" fill="${l}" opacity=".5"/>
    <path d="M3 -4l6 2M4 3l5 3" stroke="${l}" stroke-width="1.3" stroke-linecap="round"/>
    <path d="M14 -7 L20 -2 L15 6 Z" fill="#e0b000" stroke="${l}" stroke-width="1.2" stroke-linejoin="round"/>
  </g>
</g></g>`;
}

/** Körperverlauf der Figur; Niki behält seine Farben je Modus. */
function koerperVerlauf(id = "gKoerper", nr = figurNr): string {
  const f = FIGUREN[nr] ?? FIGUREN[0];
  const [c0, c1] = nr === 0 ? farben.koerper : [f.c0, f.c1];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c0}"/><stop offset="1" stop-color="${c1}"/></linearGradient>`;
}

const X = (x: number) => RAND + x * ZELLE;

/** CSS-Klassen der einmaligen Animationen (siehe style.css). */
const EFFEKTE = ["winken", "aufnehmen", "aufsteigen", "schlucken", "freuen", "funkeln", "anstossen", "einsetzen", "landen", "herausnehmen"];

/** Was im Editor auf ein Feld gesetzt oder davon entfernt werden kann. */
export type Teil = "mauer" | "ziel" | "scheibe";

const teil = (art: Teil, x: number, y: number, inhalt: string) => `<g class="teil" data-teil="${art}-${x}-${y}">${inhalt}</g>`;

/** Fünfzackiger Stern um den Ursprung. */
const STERN = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 3 : 7;
  const w = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(r * Math.cos(w)).toFixed(1)},${(r * Math.sin(w)).toFixed(1)}`;
}).join(" ");

/** Fester „Zufall“ je Feld und Ziegel: dieselbe Welt sieht immer gleich aus. */
function nuance(x: number, y: number, i: number): number {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(i, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Mauer aus einzelnen, leicht abgerundeten Ziegeln im Verband mit hellen Fugen;
 *  jeder Ziegel hat einen leicht anderen Rot- oder Braunton. */
function mauer(x: number, y: number): string {
  const a = X(x);
  const b = X(y);
  if (retro()) return dosMauer(a, b);
  let s = `<rect x="${a + 1}" y="${b + 1}" width="38" height="38" rx="4" fill="${farben.fuge}"/>`;
  let stein = 0;
  for (let reihe = 0; reihe < 4; reihe++) {
    const versatz = reihe % 2 ? -9 : 0;
    for (let spalte = 0; spalte < 3; spalte++) {
      let bx = a + 3 + versatz + spalte * 18;
      let bw = 16;
      if (bx < a + 3) {
        bw -= a + 3 - bx;
        bx = a + 3;
      }
      if (bx + bw > a + 37) bw = a + 37 - bx;
      if (bw < 4) continue;
      const farbe = farben.ziegel[Math.floor(nuance(x, y, stein++) * farben.ziegel.length)];
      s += `<rect x="${bx}" y="${b + 3 + reihe * 9}" width="${bw}" height="7.5" rx="1.8" fill="${farbe}"/>`;
      s += `<rect x="${bx + 1}" y="${b + 3.6 + reihe * 9}" width="${bw - 2}" height="1.6" rx=".8" fill="#fff" opacity=".22"/>`;
    }
  }
  return s + `<rect x="${a + 1}" y="${b + 1}" width="38" height="38" rx="4" fill="none" stroke="${farben.mauerRand}" stroke-width="1.2"/>`;
}

/** Goldene Zahnräder (hell, dunkel): unter blauen Figuren (Niki, Nova, Lilly) heben sie sich besser ab. */
const GOLD = [
  { hi: "#ffd45c", lo: "#e09a10", linie: "#7a5208", nabe: "#8f5b00", hinten: "#f3d791" },
  { hi: "#ffe08a", lo: "#e8a417", linie: "#ffe7a8", nabe: "#9a6300", hinten: "#8a6a2a" },
];
const BLAUE_FIGUREN = [0, 1, 4];

/** Zahnradform um den Ursprung: z Zähne, Außenradius ro, Innenradius ri. */
function zahnradPfad(z: number, ro: number, ri: number): string {
  const st = (2 * Math.PI) / z;
  const punkt = (w: number, r: number) => `${(r * Math.cos(w)).toFixed(2)} ${(r * Math.sin(w)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < z; i++) {
    const w = i * st;
    d += `${i ? "L" : "M"}${punkt(w, ri)} L${punkt(w + 0.15 * st, ro)} L${punkt(w + 0.5 * st, ro)} L${punkt(w + 0.65 * st, ri)} `;
  }
  return d + "Z";
}

/** Zahnrad (Nikis Sammelstück) mit Anzahl auf der Nabe. Mehrere Zahnräder liegen als Stapel: hinter dem
 *  Hauptrad bis zu drei hellere Räder, je leicht versetzt und gedreht. Die Drehung hängt fest an der
 *  Feldposition. Maße wie in der Vorlage (60er-Zelle), auf unsere Zellgröße umgerechnet. */
function muenze(x: number, y: number, n: number, ohneZahl = false, gold = false): string {
  if (retro()) return dosZahnrad(X(x), X(y), n, ohneZahl, gold);
  const g = GOLD[farben.dunkel ? 1 : 0];
  const rand = gold ? g.linie : farben.muenzRand;
  const cx = X(x) + 20;
  const cy = X(y) + 20;
  const k = ZELLE / 60;
  const rad = zahnradPfad(10, 22, 22 * 0.82);
  const drehung = nuance(x, y, 102) * 40;
  const hinten = Math.min(n - 1, 3);
  let stapel = "";
  for (let j = hinten; j >= 1; j--) {
    stapel += `<path d="${rad}" transform="translate(${-3.5 * j} ${-3.5 * j}) rotate(${drehung + j * 12})" fill="${gold ? g.hinten : farben.hinterrad}" stroke="${rand}" stroke-width="1.3" stroke-linejoin="round"/>`;
  }
  const dauer = (6 + Math.random() * 6).toFixed(1);
  const versatz = (-Math.random() * 12).toFixed(1);
  const glanz = farben.leuchten ? `<circle cx="${cx}" cy="${cy}" r="15" fill="#5aa0ff" opacity=".45" filter="url(#leuchten)"/>` : "";
  return `${glanz}<ellipse cx="${cx}" cy="${cy + 3}" rx="12" ry="10" fill="#0f2f6e" opacity=".12"/>
    <g transform="translate(${cx} ${cy}) scale(${k}) translate(${1.5 * hinten} ${1.5 * hinten})">
      ${stapel}
      <path d="${rad}" transform="rotate(${drehung})" fill="url(#${gold ? "gMuenzeGold" : "gMuenze"})" stroke="${rand}" stroke-width="1.3" stroke-linejoin="round"/>
      ${ohneZahl ? "" : zahnradNabe(n, gold ? g.nabe : undefined)}
    </g>
    <path class="glanz" style="animation-duration:${dauer}s;animation-delay:${versatz}s"
      d="M${cx + 6} ${cy - 12}l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4z"/>`;
}

/** Nabe mit Anzahl in der 60er-Vorlage, um den Ursprung. */
function zahnradNabe(n: number, nabe = farben.nabe): string {
  return `<circle r="12" fill="${nabe}" stroke="#fff" stroke-opacity=".35"/><text y="${(19 * 0.36).toFixed(2)}" class="zahnrad-zahl">${n}</text>`;
}

/** Steht Niki auf Zahnrädern, liegt deren Nabe mit der Zahl über ihm, aufrecht und am Stapel ausgerichtet. */
function zahlObenauf(x: number, y: number, n: number, nabe?: string): string {
  if (retro()) return dosZahl(X(x), X(y), n);
  const k = ZELLE / 60;
  const hinten = Math.min(n - 1, 3);
  return `<g transform="translate(${X(x) + 20} ${X(y) + 20}) scale(${k}) translate(${1.5 * hinten} ${1.5 * hinten})">${zahnradNabe(n, nabe)}</g>`;
}

/** Konvexe Hülle (monotone Kette) einer Punktmenge. */
function huelle(punkte: [number, number][]): [number, number][] {
  const p = [...punkte].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kreuz = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const unten: [number, number][] = [];
  for (const q of p) {
    while (unten.length >= 2 && kreuz(unten[unten.length - 2], unten[unten.length - 1], q) <= 0) unten.pop();
    unten.push(q);
  }
  const oben: [number, number][] = [];
  for (const q of p.reverse()) {
    while (oben.length >= 2 && kreuz(oben[oben.length - 2], oben[oben.length - 1], q) <= 0) oben.pop();
    oben.push(q);
  }
  return [...unten.slice(0, -1), ...oben.slice(0, -1)];
}

/** Risse über einer beschädigten Mauer. */
function riss(x: number, y: number): string {
  const a = X(x);
  const b = X(y);
  return `<g class="riss"><path d="M${a + 6} ${b + 4} l7 9 -4 6 8 7 -3 9 M${a + 13} ${b + 13} l9 -3 6 5 M${a + 21} ${b + 26} l8 2" fill="none" stroke="#3a0d08" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="${a + 24}" y="${b + 5}" width="10" height="7" rx="1.5" fill="${farben.fuge}"/></g>`;
}

/** Zielfeld: sehr helle rote Fläche ohne Rand (dunkel: gedämpftes Rot), bleibt auch mit Münze oder Niki darauf erkennbar. */

/** Rotes Kreuz: hier würde etwas entfernt. */
function kreuz(x: number, y: number): string {
  const a = X(x) + 11;
  const b = X(y) + 11;
  return `<path d="M${a} ${b} l18 18 M${a + 18} ${b} l-18 18" stroke="#d62828" stroke-width="4" stroke-linecap="round"/>`;
}

/** Gebogener Pfeil gegen den Uhrzeigersinn: ein Klick dreht Niki nach links. */
function drehpfeil(x: number, y: number): string {
  const cx = X(x) + ZELLE / 2;
  const cy = X(y) + ZELLE / 2;
  return `<path d="M${cx + 15} ${cy + 4} A15 15 0 1 1 ${cx + 4} ${cy - 15}" fill="none" stroke="#1f5fd6" stroke-width="3" stroke-linecap="round"/>
    <path d="M${cx + 4} ${cy - 21} L${cx + 11} ${cy - 15} L${cx + 3} ${cy - 9} Z" fill="#1f5fd6"/>`;
}


/** Markiertes Feld: vollflächig hellgrün, benachbarte Markierungen ergeben einen durchgehenden Weg. */
function markierung(x: number, y: number): string {
  if (retro()) return `<rect x="${X(x)}" y="${X(y)}" width="${ZELLE}" height="${ZELLE}" fill="url(#raster-d2)"/>`;
  return `<rect x="${X(x)}" y="${X(y)}" width="${ZELLE}" height="${ZELLE}" fill="${farben.markiert}"/>`;
}

/** Feiner Winkel auf Nikis Startfeld in Startrichtung (nur sichtbar, wenn Niki woanders steht). */
function startpfeil(x: number, y: number, richtung: number): string {
  return `<path d="M-4 -8 L5.6 0 L-4 8" transform="translate(${X(x) + ZELLE / 2} ${X(y) + ZELLE / 2}) rotate(${90 * richtung})"
    fill="none" stroke="${farben.startpfeil}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>`;
}

function zielFlaeche(x: number, y: number, erreicht = false, ankommen = false, falsch = false): string {
  if (retro()) return erreicht ? `<rect x="${X(x)}" y="${X(y)}" width="40" height="40" fill="#003d1a"/>` + dosFahne(X(x), X(y)) : dosFahne(X(x), X(y));
  const klasse = erreicht && ankommen ? "ziel-erreicht" : falsch ? "ziel-falsch" : "";
  const k = klasse ? ` class="${klasse}"` : "";
  // Hell und Dunkel (Stil S2, Fabian 25.10.): dieselbe Kachel wie beim Wegpunkt, rot offen, grün erreicht, ohne Hof
  if (farben !== DOS) return kachel(X(x), X(y), erreicht ? "#2fbf55" : "#e23b3b", klasse);
  const fill = erreicht ? farben.zielErreicht : farben.ziel;
  return `<rect x="${X(x) + 3}" y="${X(y) + 3}" width="34" height="34" rx="4" fill="${fill}"${k}/>`;
}

/** Stecknadel; steht etwas auf dem Ziel (Niki, Zahnrad), steckt sie in voller Größe schräg oben rechts (Z1), sonst in der Mitte. */
function nadel(x: number, y: number, seitlich: boolean, erreicht = false, ankommen = false, falsch = false): string {
  if (retro()) return "";
  const lage = seitlich ? `translate(${X(x) + 32} ${X(y) - 9}) rotate(20 0 21)` : `translate(${X(x) + 20} ${X(y) + 13})`;
  // Die innere Gruppe wackelt (um die Nadelspitze), die äußere bestimmt Lage und Größe.
  const gluehen = farben.leuchten && farben === DOS ? `<circle class="ziel-gluehen" cy="3" r="17" fill="#ff5a5a" opacity=".5" filter="url(#leuchten)"/>` : "";
  return `<g transform="${lage}">${gluehen}
    ${seitlich ? "" : '<ellipse cx="1" cy="21" rx="6" ry="2" fill="#000" opacity=".15"/>'}
    <g class="nadel-wackeln${ankommen ? " nadel-ankommen" : falsch ? " nadel-falsch" : ""}">
      <path d="M0 21 L0 3" stroke="#6b7280" stroke-width="2.4" stroke-linecap="round"/>
      <circle r="8.5" fill="url(#${erreicht ? "gNadelGruen" : "gNadel"})" stroke="${erreicht ? "#14652a" : "#9b1515"}" stroke-width="1.4"/>
      <circle cx="-3" cy="-3" r="2.6" fill="#fff" opacity=".85"/>
    </g></g>`;
}

function ziel(x: number, y: number): string {
  return zielFlaeche(x, y) + nadel(x, y, false);
}

function gitter(): string {
  let s = "";
  const ende = RAND + GROESSE * ZELLE;
  if (retro()) {
    for (let i = 1; i < GROESSE; i++) s += `<line x1="${X(i)}" y1="${RAND}" x2="${X(i)}" y2="${ende}"/><line x1="${RAND}" y1="${X(i)}" x2="${ende}" y2="${X(i)}"/>`;
    for (let i = 0; i <= GROESSE; i++) for (let j = 0; j <= GROESSE; j++) s += `<rect x="${X(i) - 1.5}" y="${X(j) - 1.5}" width="3" height="3" class="dos-punkt"/>`;
    return `<g class="gitter dos-gitter">${s}</g>`;
  }
  for (let i = 0; i <= GROESSE; i++) {
    s += `<line x1="${X(i)}" y1="${RAND}" x2="${X(i)}" y2="${ende}"/><line x1="${RAND}" y1="${X(i)}" x2="${ende}" y2="${X(i)}"/>`;
  }
  return `<g class="gitter">${s}</g>`;
}

/** Bild einer Figur für die Auswahl: groß nach Osten, darunter klein in alle vier Richtungen. */
/** Favicon passend zur gewählten Figur und zum Modus: die Figur von oben, auf Gold (hell) oder Nachtblau (dunkel). */
export function faviconSvg(nr: number, dunkel: boolean): string {
  // Ohne die Zustände (Schlaf, Lachen, Schaden) und ohne Scheinwerfer, die sonst per CSS ausgeblendet sind.
  const figur = figurMarkup(nr, "k")
    .replace(/<path class="scheinwerfer"[^>]*\/>/, "")
    .replace(/<path class="niki-schlaf"[^>]*\/>/, "")
    .replace(/<g class="niki-lachen"[\s\S]*?<\/g>/, "")
    .replace(/<g class="niki-schaden">[\s\S]*?<\/g>/, "");
  // Hell: Gold hinter blauen Figuren, Hellblau hinter den warmen Farben; dunkel: Nachtblau mit goldenem Rand.
  const [grund, rand] = dunkel ? ["#232c40", "#ffd45c"] : BLAUE_FIGUREN.includes(nr) ? ["#ffd45c", "#e09a10"] : ["#dbe8ff", "#3a7bf0"];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${koerperVerlauf("k", nr)}</defs>
<rect width="64" height="64" rx="14" fill="${grund}"/><rect x="2.5" y="2.5" width="59" height="59" rx="12" fill="none" stroke="${rand}" stroke-width="3"/>
<g transform="translate(29 32) scale(1.4)">${figur}</g></svg>`;
}

export function figurBild(nr: number): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
  svg.setAttribute("viewBox", "0 0 200 150");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("weltbild", "figurbild");
  const id = `gFigur${nr}`;
  const klein = [-90, 0, 90, 180].map((w, i) => `<g transform="translate(${40 + i * 40} 125) rotate(${w}) scale(0.62)">${figurMarkup(nr, id)}</g>`).join("");
  svg.innerHTML = `<defs>${koerperVerlauf(id, nr)}</defs><g transform="translate(100 55) scale(2)">${figurMarkup(nr, id)}</g>${klein}`;
  return svg;
}

/** Standbild einer Welt im aktuellen Stil (hell oder dunkel), z. B. als Vorschaubild in der Level-Auswahl. */
export function weltBild(w: Welt): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
  svg.setAttribute("viewBox", `0 0 ${BREITE} ${BREITE}`);
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("weltbild");
  let markiert = "";
  let felder = "";
  let nadeln = "";
  for (let x = 0; x < GROESSE; x++) {
    for (let y = 0; y < GROESSE; y++) {
      const f = w.felder[x][y];
      if (f.markiert) markiert += markierung(x, y);
      if (f.mauer) felder += mauer(x, y);
      if (f.ziel) felder += zielFlaeche(x, y);
      if (f.wegpunkt) felder += `<circle cx="${X(x) + ZELLE / 2}" cy="${X(y) + ZELLE / 2}" r="${f.scheiben > 0 ? 5 : 9}" fill="#e23b3b" stroke="#9b1515" stroke-width="1.5"/>`;
      if (f.scheiben > 0) felder += muenze(x, y, f.scheiben);
      if (f.ziel) nadeln += nadel(x, y, f.scheiben > 0 || (w.start.x === x && w.start.y === y));
    }
  }
  const { x, y, richtung } = w.start;
  const n = GROESSE * ZELLE;
  svg.innerHTML = `<rect x="${RAND - 6}" y="${RAND - 6}" width="${n + 12}" height="${n + 12}" rx="12" class="boden"/>${markiert}${gitter()}${felder}
    <rect x="${RAND - 5}" y="${RAND - 5}" width="${n + 10}" height="${n + 10}" rx="10" class="rahmen"/>
    <g transform="translate(${X(x) + ZELLE / 2} ${X(y) + ZELLE / 2}) rotate(${90 * richtung})">${figurMarkup()}</g>${nadeln}`;
  return svg;
}

/** Werkzeug-Knopf F2 (Hell/Dunkel): dasselbe Bild wie auf dem Feld, herangezoomt; Niki mit ganzem Feld.
 *  Die Verläufe (Zahnrad, Nadel, Figur) kommen aus den defs des Spielfelds. Leer bei unbekanntem Werkzeug. */
export function werkzeugBild(werkzeug: string): string {
  const a = X(0);
  const inhalt: Record<string, () => string> = {
    niki: () => `<g transform="translate(${a + ZELLE / 2} ${a + ZELLE / 2})">${figurMarkup()}</g>`,
    mauer: () => mauer(0, 0),
    scheibe: () => muenze(0, 0, 1, true),
    ziel: () => zielFlaeche(0, 0) + nadel(0, 0, false),
    markieren: () => markierung(0, 0),
    wegpunkt: () => led(a, a, false, farben.dunkel),
  };
  if (werkzeug === "loeschen") return radierer(farben.dunkel);
  if (!inhalt[werkzeug]) return "";
  // 15 % je Seite enger, damit das Bild den Knopf füllt; Niki braucht das ganze Feld
  const r = werkzeug === "niki" ? 0 : 6;
  return `<svg class="weltbild werkzeug-bild" viewBox="${a + r} ${a + r} ${ZELLE - 2 * r} ${ZELLE - 2 * r}" aria-hidden="true">${inhalt[werkzeug]()}</svg>`;
}

/** Löschen-Werkzeug L1: Radiergummi rot-weiß, schräg, mit Krümeln. */
function radierer(dunkel: boolean): string {
  const linie = dunkel ? "#151b28" : "#4b5260";
  const kruemel = dunkel ? "#a4aec3" : "#9aa3b2";
  return `<svg class="werkzeug-bild" viewBox="6 6 28 28" aria-hidden="true"><defs>
    <linearGradient id="radiererWeiss" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#c9d0dc"/></linearGradient>
    <linearGradient id="radiererRot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb3b3"/><stop offset=".55" stop-color="#e23b3b"/><stop offset="1" stop-color="#9b1515"/></linearGradient></defs>
    <ellipse cx="20" cy="31.5" rx="9" ry="1.6" fill="#000" opacity="${dunkel ? 0.3 : 0.15}"/>
    <g transform="rotate(-35 20 21)">
      <rect x="9" y="15.5" width="22" height="11" rx="2.6" fill="url(#radiererWeiss)" stroke="${linie}" stroke-width="1.3"/>
      <path d="M17 15.5H28.4a2.6 2.6 0 0 1 2.6 2.6V23.9a2.6 2.6 0 0 1-2.6 2.6H17Z" fill="url(#radiererRot)" stroke="#9b1515" stroke-width="1.3"/>
      <rect x="19" y="17" width="9" height="2" rx="1" fill="#fff" opacity=".75"/>
    </g>
    <rect x="11" y="29" width="1.6" height="1.6" rx=".4" fill="${kruemel}"/><rect x="14.2" y="30.2" width="1.3" height="1.3" rx=".4" fill="${kruemel}"/><rect x="8.6" y="30.6" width="1.2" height="1.2" rx=".4" fill="${kruemel}"/></svg>`;
}

/** Zeichnet die Welt. Niki bleibt dasselbe Element, damit Fahren und Drehen weich animiert werden. */
export class WeltAnsicht {
  private felder: SVGElement;
  private effekte: SVGElement;
  /** Stecknadeln liegen über Niki, damit das Ziel immer sichtbar bleibt. */
  private nadeln: SVGElement;
  private zahlen: SVGElement;
  private aufZahnradTimer: number | undefined;
  private niki: SVGElement;
  private figur: SVGElement;
  private winkel = 0;
  private schnarchen: SVGElement | null = null;
  /** Beschädigte Mauern ("x,y") und ob Niki demoliert ist; heilt nach 10 s oder bei „Zum Anfang“. */
  private risse = new Set<string>();
  private heilTimer: number | undefined;
  private rauch: SVGElement | null = null;
  private letzteWelt: Welt | null = null;
  private defsEl: SVGElement;
  private hover: SVGElement;
  private vorschau: SVGElement;
  private markierungen: SVGElement;
  private spur: SVGElement;
  /** Funkenschweif (Belohnung für alle Knobel-Level) */
  readonly funken: Funkenschweif;
  private funkenEbene: SVGGElement;
  private letzterOrt = "";
  private blase: SVGElement;
  private blasenTimer: number | undefined;
  /** N3: mehrzeilige Sprechblase, in der Niki einen Satz sagt */
  private rede = el("g", { class: "sprechblase rede" });
  private redeTimer: number | undefined;
  private letzteRichtung = 0;
  // Wegpunkte: LEDs unter den Zahnrädern, ihr Schein über Mauern und Zahnrädern
  private wpLeds: SVGElement;
  private wpSchein: SVGElement;
  private wpZustand: WegpunktZustand = { gruen: new Set(), aus: false, alle: false };
  private wpSchluessel = "";
  /** Aufploppen bzw. Erlöschen nur einmal zeigen, nicht bei jedem Neuzeichnen (sonst blinken erreichte Wegpunkte bei jeder Bewegung) */
  private wpNeuGezeigt = "";
  private wpAusGezeigt = false;
  /** false, solange Niki noch auf dem Ziel steht, auf dem er begonnen hat (dann bleibt es rot) */
  zielAktiv = true;
  /** gerade auf dem Ziel angekommen: Nadel wackelt, Fläche leuchtet (nur bei diesem einen Zeichnen) */
  private zielAnkunft = false;
  private warAmZiel = false;
  /** Ist alles erledigt (Zahnräder, Wegpunkte)? Sonst bleibt das Ziel rot und wackelt bei der Ankunft. */
  zielBereit: () => boolean = () => true;
  private zielFalsch = false;
  private warAufZiel = false;

  constructor(private svg: SVGSVGElement) {
    svg.setAttribute("viewBox", `0 0 ${BREITE} ${BREITE}`);
    this.felder = el("g");
    this.effekte = el("g");
    this.nadeln = el("g");
    this.zahlen = el("g", { class: "zahl-obenauf" });
    this.blase = svgTeil(`<rect x="-112" y="-34" width="224" height="26" rx="13" class="blase-flaeche"/>
      <path d="M-6 -9 L0 -2 L6 -9 Z" class="blase-flaeche"/>
      <text y="-16" class="blase-text">Klick mich, dann drehe ich mich!</text>`);
    this.blase.classList.add("sprechblase");
    this.hover = el("rect", { width: ZELLE - 4, height: ZELLE - 4, rx: 5, class: "feld-hover" });
    this.vorschau = el("g", { class: "vorschau" });
    this.markierungen = el("g");
    this.spur = el("g", { class: "spur" });
    this.wpLeds = el("g", { class: "wegpunkte" });
    this.wpSchein = el("g", { class: "wegpunkt-schein" });
    this.figur = svgTeil(figurMarkup());
    this.figur.classList.add("niki-figur");
    this.niki = el("g", { class: "niki" });
    this.niki.append(this.figur);
    this.funkenEbene = el("g", { class: "funken", filter: "url(#funkenGlut)" }) as SVGGElement;
    this.funken = new Funkenschweif(this.funkenEbene, () => {
      // Lage während der Fahrt aus der laufenden CSS-Bewegung
      const m = new DOMMatrixReadOnly(getComputedStyle(this.niki).transform);
      return { x: m.e, y: m.f, winkel: (Math.atan2(m.b, m.a) * 180) / Math.PI };
    });
    // Jeder Niki blinzelt in einem etwas anderen Takt.
    this.niki.style.setProperty("--blinzel-versatz", `${-Math.random() * 4}s`);
    const rahmen = `<rect x="${RAND - 5}" y="${RAND - 5}" width="${GROESSE * ZELLE + 10}" height="${GROESSE * ZELLE + 10}" rx="10" class="rahmen"/>
      <rect x="${RAND - 1.5}" y="${RAND - 1.5}" width="${GROESSE * ZELLE + 3}" height="${GROESSE * ZELLE + 3}" rx="6" class="rahmen-innen"/>`;
    this.defsEl = el("defs");
    this.defsEl.innerHTML = defs();
    svg.replaceChildren(this.defsEl, svgTeil(`<rect x="${RAND - 6}" y="${RAND - 6}" width="${GROESSE * ZELLE + 12}" height="${GROESSE * ZELLE + 12}" rx="12" class="boden" filter="url(#schatten)"/>`), this.markierungen, svgTeil(gitter()), this.spur, this.wpLeds, this.felder, this.wpSchein, svgTeil(rahmen), this.hover, this.vorschau, this.funkenEbene, this.niki, this.zahlen, this.effekte, this.nadeln, this.blase, this.rede);
  }

  /** Neuer Zustand der Wegpunkte (grün, aus, alle); zeichnet sie neu. */
  setzeWegpunkte(z: WegpunktZustand): void {
    this.wpZustand = z;
    this.wpSchluessel = "";
    if (this.letzteWelt) this.zeichneWegpunkte(this.letzteWelt);
    window.setTimeout(() => {
      // „neu“ und „ausNeu“ gelten nur für das eine Aufploppen bzw. Aufblitzen
      for (const g of this.svg.querySelectorAll(".wp.neu")) g.classList.remove("neu");
    }, 700);
  }
  /** Kurzer Effekt an einer LED samt Schein (zuck beim Antippen) oder Hervorhebung (hover). */
  wegpunktEffekt(feld: string, klasse: "zuck" | "hover", an = true, ms = 0): void {
    const teile = this.svg.querySelectorAll(`.wp[data-feld="${feld}"]`);
    for (const g of teile) {
      if (klasse === "hover") {
        g.classList.toggle("hover", an);
        continue;
      }
      g.classList.remove(klasse);
      void (g as SVGGraphicsElement).getBoundingClientRect();
      g.classList.add(klasse);
      window.setTimeout(() => g.classList.remove(klasse), ms || 600);
    }
  }
  /** Felder mit Wegpunkt, die gerade an sind (für die zufälligen Variationen) */
  /** Zu früh auf dem Ziel: liegende Zahnräder und fehlende Wegpunkte blinken kurz auf. */
  zeigeFehlendes(): void {
    const teile = [...this.svg.querySelectorAll<SVGGElement>('[data-teil^="scheibe-"]')];
    if (!this.wpZustand.aus) teile.push(...[...this.svg.querySelectorAll<SVGGElement>(".wegpunkte .wp")].filter((g) => !this.wpZustand.gruen.has(g.dataset.feld ?? "")));
    for (const g of teile) {
      g.classList.remove("fehlt-blink");
      void g.getBoundingClientRect();
      g.classList.add("fehlt-blink");
      window.setTimeout(() => g.classList.remove("fehlt-blink"), 1300);
    }
  }
  private zeichneWegpunkte(w: Welt): void {
    const z = this.wpZustand;
    const liste: [number, number][] = [];
    for (let x = 0; x < GROESSE; x++) for (let y = 0; y < GROESSE; y++) if (w.felder[x][y].wegpunkt) liste.push([x, y]);
    // Nachbarn mit Mauer oder Zahnrad bestimmen den Schein; nur neu zeichnen, wenn sich etwas geändert hat (sonst springt das Blinken)
    const umgebung = liste.map(([x, y]) => {
      let t = "";
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const a = x + dx, b = y + dy;
          if ((dx || dy) && a >= 0 && b >= 0 && a < GROESSE && b < GROESSE) t += w.felder[a][b].mauer ? "m" : w.felder[a][b].scheiben > 0 ? "z" : ".";
        }
      return t + (w.felder[x][y].scheiben > 0 ? "Z" : "");
    });
    const nikiFeld = `${w.niki.x},${w.niki.y}`;
    const schluessel = `${nikiFeld}|${liste.join(";")}|${umgebung.join(",")}|${[...z.gruen].sort().join(";")}|${z.aus}|${z.alle}|${farben.dunkel}`;
    if (schluessel === this.wpSchluessel) return;
    this.wpSchluessel = schluessel;
    const dunkel = farben.dunkel;
    const zustand = (k: string) => (z.aus ? "aus" : z.gruen.has(k) ? "gruen" : "rot");
    // Das rote Blinken läuft weiter im gleichen Takt, auch wenn neu gezeichnet wird
    const takt = `--wp-takt:-${(performance.now() % 1600).toFixed(0)}ms`;
    let leds = "";
    let licht = "";
    for (const [x, y] of liste) {
      const k = `${x},${y}`;
      const f = w.felder[x][y];
      const neu = (z.neu === k && this.wpNeuGezeigt !== k) || (z.ausNeu && z.aus && !this.wpAusGezeigt) ? " neu" : "";
      // Steht Niki darauf, leuchtet statt der LED ein Schein unter ihm (aus: gar nichts)
      if (k === nikiFeld) {
        if (!z.aus) leds += `<g class="wp unter-niki ${zustand(k)}${neu}" data-feld="${k}" style="${takt}">${retro() ? dosWp(X(x), X(y), true) : scheinUnterNiki(X(x) + ZELLE / 2, X(y) + ZELLE / 2)}</g>`;
      } else leds += `<g class="wp ${zustand(k)}${neu}" data-feld="${k}" style="${takt}">${retro() ? dosWp(X(x), X(y), false, f.scheiben > 0) : led(X(x), X(y), f.scheiben > 0, dunkel)}</g>`;
      const ziele: string[] = [];
      for (let dx = -1; dx <= 1; dx++)
        for (let dy = -1; dy <= 1; dy++) {
          const a = x + dx, b = y + dy;
          if ((!dx && !dy) || a < 0 || b < 0 || a >= GROESSE || b >= GROESSE) continue;
          const n = w.felder[a][b];
          if (n.mauer) ziele.push(scheinMauer(X(a), X(b)));
          else if (n.scheiben > 0) ziele.push(scheinZahnrad(X(a), X(b)));
        }
      const sch = schein(X(x) + ZELLE / 2, X(y) + ZELLE / 2, ziele, dunkel);
      if (sch) licht += `<g class="wp ${zustand(k)}" data-feld="${k}" style="${takt}">${sch}</g>`;
    }
    this.wpNeuGezeigt = z.gruen.size ? (z.neu ?? this.wpNeuGezeigt) : "";
    this.wpAusGezeigt = z.aus && !!z.ausNeu;
    this.wpLeds.innerHTML = leds;
    this.wpSchein.innerHTML = licht;
    this.wpLeds.classList.toggle("alle", z.alle && !z.aus);
  }

  /** Rechnet einen Klick in Feldkoordinaten um, oder null außerhalb der Welt. */
  feldBei(clientX: number, clientY: number): [number, number] | null {
    const box = this.svg.getBoundingClientRect();
    const x = Math.floor((((clientX - box.left) / box.width) * BREITE - RAND) / ZELLE);
    const y = Math.floor((((clientY - box.top) / box.height) * BREITE - RAND) / ZELLE);
    return x >= 0 && y >= 0 && x < GROESSE && y < GROESSE ? [x, y] : null;
  }

  /** dauer: Länge der Bewegungsanimation in ms; 0 springt sofort. */
  zeichne(w: Welt, dauer = 0): void {
    this.letzteWelt = w;
    const aufZiel = w.felder[w.niki.x][w.niki.y].ziel && this.zielAktiv;
    const amZiel = aufZiel && this.zielBereit();
    this.zielAnkunft = amZiel && !this.warAmZiel;
    this.warAmZiel = amZiel;
    this.zielFalsch = aufZiel && !amZiel && !this.warAufZiel;
    this.warAufZiel = aufZiel;
    let m = "";
    for (let x = 0; x < GROESSE; x++) for (let y = 0; y < GROESSE; y++) if (w.felder[x][y].markiert) m += markierung(x, y);
    this.markierungen.innerHTML = m;
    let s = "";
    if (w.niki.x !== w.start.x || w.niki.y !== w.start.y) s += startpfeil(w.start.x, w.start.y, w.start.richtung);
    for (let x = 0; x < GROESSE; x++) {
      for (let y = 0; y < GROESSE; y++) {
        const f = w.felder[x][y];
        if (f.mauer) s += teil("mauer", x, y, mauer(x, y) + (this.risse.has(`${x},${y}`) ? riss(x, y) : ""));
        // Steht Niki auf dem Ziel, wird es grün.
        const hier = w.niki.x === x && w.niki.y === y;
        if (f.ziel) s += teil("ziel", x, y, zielFlaeche(x, y, hier && amZiel, this.zielAnkunft, hier && this.zielFalsch));
        const unterNiki = w.niki.x === x && w.niki.y === y;
        if (f.scheiben > 0) s += teil("scheibe", x, y, muenze(x, y, f.scheiben, unterNiki, unterNiki && BLAUE_FIGUREN.includes(figurNr)));
      }
    }
    this.felder.innerHTML = s;
    this.zeichneWegpunkte(w);
    let n = "";
    for (let x = 0; x < GROESSE; x++) {
      for (let y = 0; y < GROESSE; y++) {
        const f = w.felder[x][y];
        if (!f.ziel) continue;
        const belegt = f.scheiben > 0 || (w.niki.x === x && w.niki.y === y);
        const hier = w.niki.x === x && w.niki.y === y;
        n += teil("ziel", x, y, nadel(x, y, belegt, hier && amZiel, this.zielAnkunft, hier && this.zielFalsch));
      }
    }
    this.nadeln.innerHTML = n;
    // Retro-DOS: kein Scheinwerferlicht, also auch kein Lichtschein auf Mauern und Zahnrädern
    if (farben.leuchten && !retro()) {
      this.strahleAn(w);
      this.werfeSchatten(w);
    }

    // Drehung immer auf dem kürzeren Weg, auch von Süden nach Osten.
    const { x, y, richtung } = w.niki;
    let delta = ((richtung - this.letzteRichtung) % 4 + 4) % 4;
    if (delta === 3) delta = -1;
    this.winkel += 90 * delta; // im Uhrzeigersinn wie die Richtungswerte
    this.letzteRichtung = richtung;
    this.niki.style.transitionDuration = `${dauer}ms`;
    this.niki.style.transform = `translate(${X(x) + ZELLE / 2}px, ${X(y) + ZELLE / 2}px) rotate(${this.winkel}deg)`;
    // Funkenschweif nur beim Fahren (nicht beim Drehen und nicht beim Springen)
    const ort = `${x},${y}`;
    if (this.letzterOrt && ort !== this.letzterOrt && dauer > 0) this.funken.fahre(dauer);
    this.letzterOrt = ort;

    const unten = w.felder[x][y].scheiben;
    const gold = BLAUE_FIGUREN.includes(figurNr);
    window.clearTimeout(this.aufZahnradTimer);
    // R3 (Fabian 02.11.): auf Zahnrädern ist die Figur im Stillstand immer ruhig halb durchsichtig mit der Zahl obenauf, kein Aus- und Einblenden
    const setze = () => {
      this.niki.classList.toggle("auf-zahnrad", unten > 0);
      this.zahlen.innerHTML = unten > 0 ? zahlObenauf(x, y, unten, gold ? GOLD[farben.dunkel ? 1 : 0].nabe : undefined) : "";
    };
    if (unten > 0 && dauer > 0) {
      if (!this.niki.classList.contains("auf-zahnrad")) this.zahlen.innerHTML = "";
      this.aufZahnradTimer = window.setTimeout(setze, dauer);
    } else setze();
  }

  /** Spielt eine CSS-Animation an einem Element einmal ab und entfernt danach die Klasse bzw. das Element. */
  private einmal(e: SVGElement, klasse: string, entfernen: boolean): void {
    e.classList.remove(...EFFEKTE);
    void e.getBoundingClientRect(); // Neustart der Animation erzwingen
    e.classList.add(klasse);
    const fertig = () => (entfernen ? e.remove() : e.classList.remove(klasse));
    e.addEventListener("animationend", fertig, { once: true });
    // Falls animationend ausbleibt (z. B. im Hintergrund-Tab), trotzdem aufräumen.
    window.setTimeout(fertig, 2000);
  }

  /** Im Editor gesetzt: das Teil fällt federnd ins Feld. */
  eingesetzt(art: Teil, x: number, y: number): void {
    for (const g of this.svg.querySelectorAll<SVGElement>(`[data-teil="${art}-${x}-${y}"]`)) this.einmal(g, "einsetzen", false);
  }

  /** Im Editor entfernt: eine Mauer wird eingerissen (Ziegel fallen auseinander), Ziel und Münzen springen heraus. */
  entfernt(art: Teil, x: number, y: number, anzahl = 1): void {
    const g = svgTeil(art === "mauer" ? mauer(x, y) : art === "ziel" ? ziel(x, y) : muenze(x, y, anzahl));
    this.effekte.append(g);
    if (art === "mauer") {
      for (const stein of Array.from(g.children) as SVGElement[]) {
        stein.classList.add("truemmer");
        stein.style.setProperty("--dx", `${(Math.random() - 0.5) * 50}px`);
        stein.style.setProperty("--dy", `${20 + Math.random() * 40}px`);
        stein.style.setProperty("--dreh", `${(Math.random() - 0.5) * 120}deg`);
        stein.style.animationDelay = `${Math.random() * 120}ms`;
      }
    } else {
      g.classList.add("herausnehmen");
    }
    window.setTimeout(() => g.remove(), 900);
  }

  /** Markiert das Feld unter der Maus dezent (null: keine Markierung). */
  zeigeHover(feld: [number, number] | null): void {
    this.hover.classList.toggle("sichtbar", feld !== null);
    if (feld) {
      this.hover.setAttribute("x", String(X(feld[0]) + 2));
      this.hover.setAttribute("y", String(X(feld[1]) + 2));
    }
  }

  /** Durchsichtige Vorschau dessen, was ein Klick mit dem Werkzeug auf dem Feld bewirken würde. */
  zeigeVorschau(feld: [number, number] | null, werkzeug: string, w: Welt): void {
    if (!feld) {
      this.vorschau.innerHTML = "";
      return;
    }
    const [x, y] = feld;
    const f = w.felder[x][y];
    const aufNiki = w.niki.x === x && w.niki.y === y;
    const weg = (inhalt: string) => `<g class="vorschau-weg">${inhalt}${kreuz(x, y)}</g>`;
    let s = "";
    switch (werkzeug) {
      case "mauer":
        if (!aufNiki) s = f.mauer ? weg("") : mauer(x, y);
        break;
      case "scheibe":
        if (!f.mauer && !f.ziel) s = f.scheiben < 9 ? muenze(x, y, f.scheiben + 1) : "";
        break;
      case "loeschen":
        if (f.scheiben > 0 || f.mauer) s = weg("");
        break;
      case "ziel":
        if (!f.mauer) s = f.ziel ? weg("") : zielFlaeche(x, y) + nadel(x, y, aufNiki);
        break;
      case "markieren":
        if (!f.mauer) s = f.markiert ? weg("") : markierung(x, y);
        break;
      case "wegpunkt":
        if (!f.mauer && !f.ziel) s = f.wegpunkt ? weg("") : `<g class="wp rot">${retro() ? dosWp(X(x), X(y), false, f.scheiben > 0) : led(X(x), X(y), f.scheiben > 0, farben.dunkel)}</g>`;
        break;
      case "niki":
        if (!f.mauer && !aufNiki) {
          s = `<g transform="translate(${X(x) + ZELLE / 2} ${X(y) + ZELLE / 2}) rotate(${90 * w.niki.richtung})">${figurMarkup()}</g>`;
        } else if (aufNiki) {
          s = drehpfeil(x, y);
        }
        break;
    }
    // etwas größer um die Feldmitte (als Hülle, damit die eigene Lage der Teile erhalten bleibt)
    const mx = X(x) + ZELLE / 2;
    const my = X(y) + ZELLE / 2;
    this.vorschau.innerHTML = s ? `<g transform="translate(${mx} ${my}) scale(1.08) translate(${-mx} ${-my})">${s}</g>` : "";
  }

  /** N3 (Fabian 17.12.): Niki sagt einen Satz (in gesperrten AB-Leveln das Ziel), mehrzeilig über ihm, nach ms wieder weg. */
  sage(text: string, w: Welt, ms = 6000): void {
    const zeilen: string[] = [];
    for (const wort of text.split(/\s+/).filter(Boolean)) {
      const letzte = zeilen[zeilen.length - 1];
      if (letzte !== undefined && `${letzte} ${wort}`.length <= 30) zeilen[zeilen.length - 1] = `${letzte} ${wort}`;
      else zeilen.push(wort);
    }
    const breite = Math.max(...zeilen.map((z) => z.length)) * 7.4 + 26;
    const hoehe = zeilen.length * 17 + 10;
    const nx = X(w.niki.x) + ZELLE / 2;
    const cx = Math.min(Math.max(nx, breite / 2 + 4), BREITE - breite / 2 - 4);
    const oben = X(w.niki.y) - 9 - hoehe >= 2;
    const y0 = oben ? X(w.niki.y) - 9 - hoehe : X(w.niki.y) + ZELLE + 9;
    const sx = Math.min(Math.max(nx, cx - breite / 2 + 14), cx + breite / 2 - 14);
    const spitze = oben ? `M${sx - 6} ${y0 + hoehe - 1} L${sx} ${y0 + hoehe + 6} L${sx + 6} ${y0 + hoehe - 1} Z` : `M${sx - 6} ${y0 + 1} L${sx} ${y0 - 6} L${sx + 6} ${y0 + 1} Z`;
    this.rede.replaceChildren(
      el("rect", { x: cx - breite / 2, y: y0, width: breite, height: hoehe, rx: 12, class: "blase-flaeche" }),
      el("path", { d: spitze, class: "blase-flaeche" }),
      ...zeilen.map((z, i) => el("text", { x: cx, y: y0 + 18 + i * 17, class: "blase-text" }, z)),
    );
    this.rede.classList.add("sichtbar");
    window.clearTimeout(this.redeTimer);
    this.redeTimer = window.setTimeout(() => this.rede.classList.remove("sichtbar"), ms);
  }

  /** G1 (Fabian 17.12.): die Zielnadel flattert einmal kurz (ruhig und im DOS-Stil ohne Bewegung, siehe CSS). */
  flattere(x: number, y: number): void {
    for (const n of this.nadeln.querySelectorAll<SVGGElement>(".nadel-wackeln")) {
      const r = n.getBoundingClientRect();
      const s = this.svg.getBoundingClientRect();
      const m = s.width / BREITE;
      const fx = (r.left + r.width / 2 - s.left) / m;
      const fy = (r.bottom - s.top) / m;
      if (Math.abs(fx - (X(x) + ZELLE / 2)) > ZELLE || Math.abs(fy - (X(y) + ZELLE / 2)) > ZELLE) continue;
      n.classList.remove("nadel-flattern");
      void n.getBoundingClientRect();
      n.classList.add("nadel-flattern");
      window.setTimeout(() => n.classList.remove("nadel-flattern"), 900);
    }
  }
  /** U1: Niki wird gekitzelt (lachendes Gesicht) für ms */
  kitzle(ms = 1500): void {
    this.figur.classList.add("gekitzelt");
    window.setTimeout(() => this.figur.classList.remove("gekitzelt"), ms);
  }
  /** S1 (Fabian 17.12.): Der geheime Stein fliegt als goldener Stern im Bogen zu Niki; in der Mauer bleibt kurz ein Loch,
   *  dann schiebt sich ein neuer Stein hinein. Nur Bild: die Mauer bleibt für das Programm bestehen. ruhig: ohne Flug. */
  geheimFlug(x: number, y: number, w: Welt, ruhig: boolean, fertig: () => void): void {
    if (ruhig || retro()) return fertig();
    const loch = el("rect", { x: X(x) + 2, y: X(y) + 2, width: ZELLE - 4, height: ZELLE - 4, rx: 3, class: "geheim-loch" });
    const stern = el("text", { x: 0, y: 9, class: "geheim-stern" }, "★");
    const flieger = el("g");
    flieger.append(stern);
    this.effekte.append(loch, flieger);
    const [ax, ay] = [X(x) + ZELLE / 2, X(y) + ZELLE / 2];
    const [bx, by] = [X(w.niki.x) + ZELLE / 2, X(w.niki.y) + ZELLE / 2];
    const hoch = Math.min(ay, by) - 70;
    const start = performance.now();
    const dauer = 900;
    const schritt = (jetzt: number) => {
      const t = Math.min(1, (jetzt - start) / dauer);
      const u = 1 - t;
      const px = u * u * ax + 2 * u * t * ((ax + bx) / 2) + t * t * bx;
      const py = u * u * ay + 2 * u * t * hoch + t * t * by;
      flieger.setAttribute("transform", `translate(${px} ${py}) scale(${1 + 0.4 * Math.sin(Math.PI * t)})`);
      if (t < 1) return void requestAnimationFrame(schritt);
      flieger.remove();
      fertig();
    };
    requestAnimationFrame(schritt);
    window.setTimeout(() => loch.remove(), 2200);
  }
  /** R2 (Fabian 17.12.): der schon gefundene geheime Stein schimmert einmal kurz golden; ruhig/DOS: kurz festes Gelb */
  schimmere(x: number, y: number, ruhig: boolean): void {
    const r = el("rect", { x: X(x) + 1, y: X(y) + 1, width: ZELLE - 2, height: ZELLE - 2, rx: 3, class: ruhig || retro() ? "geheim-schimmer fest" : "geheim-schimmer" });
    this.effekte.append(r);
    window.setTimeout(() => r.remove(), ruhig || retro() ? 800 : 1000);
  }
  /** Maus berührt Niki: er lacht (nur das Gesicht ändert sich) und zeigt den Tipp zum Drehen. */
  nikiBeruehrt(an: boolean, w: Welt, mitTipp: boolean, tipp = "Klick mich, dann drehe ich mich!"): void {
    this.blase.querySelector("text")!.textContent = tipp;
    this.figur.classList.toggle("gekitzelt", an);
    this.blase.classList.toggle("sichtbar", an && mitTipp);
    window.clearTimeout(this.blasenTimer);
    // Der Tipp verschwindet nach einigen Sekunden von selbst (erneut über Niki fahren zeigt ihn wieder).
    if (an && mitTipp) this.blasenTimer = window.setTimeout(() => this.blase.classList.remove("sichtbar"), 3500);
    if (an) {
      // Blase über Niki, am Rand nach innen verschoben, damit sie nicht abgeschnitten wird
      const cx = Math.min(Math.max(X(w.niki.x) + ZELLE / 2, 116), BREITE - 116);
      const cy = X(w.niki.y) + (w.niki.y === 0 ? ZELLE + 36 : 0);
      this.blase.setAttribute("transform", `translate(${cx} ${cy})${w.niki.y === 0 ? " scale(1 -1)" : ""}`);
      this.blase.querySelector("text")!.setAttribute("transform", w.niki.y === 0 ? "scale(1 -1) translate(0 32)" : "");
    }
  }

  /** Fahrspur „Punkte wachsen mit“: je Wegstück zwischen zwei Feldmitten eine gerade Punktlinie; je öfter
   *  Niki das Stück fährt (egal in welche Richtung), desto größer und kräftiger die Punkte. */
  private spurZaehler = new Map<string, number>();

  /** S1 (Fabian 25.11.): das Spurstück erscheint erst, wenn Niki das nächste Feld betreten hat (nach verzoegerung ms),
   *  und blendet dann in 0,3 s ein (CSS .spur .neu; im DOS-Stil und mit „Bewegung reduzieren“ ohne Effekt). */
  private spurWartet = new Map<number, string>();
  private spurNeu = "";
  spurSchritt(von: [number, number], nach: [number, number], verzoegerung = 0): void {
    const [a, b] = [von.join(","), nach.join(",")].sort();
    const schluessel = `${a}|${b}`;
    if (verzoegerung <= 0) return this.spurSetzen(schluessel);
    const t = window.setTimeout(() => {
      this.spurWartet.delete(t);
      this.spurSetzen(schluessel);
    }, verzoegerung);
    this.spurWartet.set(t, schluessel);
  }
  private spurSetzen(schluessel: string): void {
    const n = this.spurZaehler.get(schluessel) ?? 0;
    this.spurZaehler.set(schluessel, n + 1);
    this.spurNeu = n === 0 ? schluessel : "";
    this.zeichneSpur();
    this.spurNeu = "";
  }
  /** noch wartende Spurstücke sofort setzen (vor dem Sichern) oder verwerfen */
  private spurWartendeAbschliessen(setzen: boolean): void {
    for (const [t, schluessel] of this.spurWartet) {
      window.clearTimeout(t);
      if (setzen) this.spurZaehler.set(schluessel, (this.spurZaehler.get(schluessel) ?? 0) + 1);
    }
    this.spurWartet.clear();
  }

  private zeichneSpur(): void {
    let s = "";
    for (const [schluessel, n] of this.spurZaehler) {
      const [[ax, ay], [bx, by]] = schluessel.split("|").map((t) => t.split(",").map((z) => X(Number(z)) + ZELLE / 2));
      void n; // F1: die Spur sieht immer gleich aus, egal wie oft Niki den Weg fährt (Zähler nur fürs Sichern)
      if (retro()) {
        for (let k = 0; k < 4; k++) s += `<rect x="${ax + ((bx - ax) * k) / 4 - 2}" y="${ay + ((by - ay) * k) / 4 - 2}" width="4" height="4" class="dos-spur"/>`;
        continue;
      }
      s += `<path d="M${ax} ${ay} L${bx} ${by}"${schluessel === this.spurNeu ? ' class="neu"' : ""}/>`;
    }
    this.spur.innerHTML = s;
  }

  spurSichern(): string {
    if (this.spurWartet.size) {
      this.spurWartendeAbschliessen(true);
      this.zeichneSpur();
    }
    return JSON.stringify([...this.spurZaehler]);
  }

  spurWiederherstellen(gesichert: string): void {
    this.spurWartendeAbschliessen(false);
    this.spurZaehler = new Map(JSON.parse(gesichert));
    this.zeichneSpur();
  }

  /** Rückgängig: Spur und Münzen blenden kurz auf, Niki landet. */
  wiederhergestellt(): void {
    for (const e of [this.spur, this.felder]) {
      e.classList.remove("auftauchen");
      void e.getBoundingClientRect();
      e.classList.add("auftauchen");
      window.setTimeout(() => e.classList.remove("auftauchen"), 800);
    }
    this.einmal(this.figur, "landen", false);
  }

  loescheSpur(): void {
    this.spurWartendeAbschliessen(false);
    this.spurZaehler.clear();
    this.spur.replaceChildren();
  }

  /** Andere Figur wählen (nur Darstellung). */
  setzeFigur(nr: number): void {
    figurNr = FIGUREN[nr] ? nr : 0;
    this.funken.setzeFigur(FIGUREN[figurNr].name, FIGUREN[figurNr].c0, farben.dunkel);
    this.defsEl.innerHTML = defs();
    this.figur.innerHTML = figurMarkup();
    if (this.letzteWelt) this.zeichne(this.letzteWelt);
  }

  /** Hell, dunkel oder Kontrast; zeichnet die Welt sofort neu. */
  setzeThema(dunkel: boolean, kontrast = false): void {
    farben = kontrast ? DOS : dunkel ? DUNKEL : HELL;
    setzeLedFarbe(kontrast);
    this.figur.innerHTML = figurMarkup();
    this.funken.setzeFigur(FIGUREN[figurNr].name, FIGUREN[figurNr].c0, dunkel);
    this.defsEl.innerHTML = defs();
    this.svg.classList.toggle("dunkel", dunkel);
    if (this.letzteWelt) this.zeichne(this.letzteWelt);
  }

  /** Im Dunkeln: Mauern und Zahnräder halten das Scheinwerferlicht auf. Eine Maske nimmt dem Lichtkegel
   *  die Flächen der Hindernisse und die Schatten dahinter; das Licht scheint nur an ihnen vorbei. */
  private werfeSchatten(w: Welt): void {
    let maske = this.defsEl.querySelector<SVGMaskElement>("#lichtMaske");
    if (!maske) {
      maske = el("mask", { id: "lichtMaske", maskUnits: "userSpaceOnUse", x: -60, y: -200, width: 400, height: 400 }) as SVGMaskElement;
      this.defsEl.append(maske);
    }
    this.figur.querySelector(".scheinwerfer")?.setAttribute("mask", "url(#lichtMaske)");
    const { x: nx, y: ny, richtung } = w.niki;
    // Weltkoordinaten relativ zu Niki in Nikis eigene Lage drehen (Blick nach Osten = +x)
    const w0 = (richtung * Math.PI) / 2;
    const lokal = (dx: number, dy: number): [number, number] => [dx * Math.cos(w0) + dy * Math.sin(w0), -dx * Math.sin(w0) + dy * Math.cos(w0)];
    const quelle: [number, number] = [16, 0];
    const schatten: string[] = [];
    for (let x = Math.max(0, nx - 4); x <= Math.min(GROESSE - 1, nx + 4); x++) {
      for (let y = Math.max(0, ny - 4); y <= Math.min(GROESSE - 1, ny + 4); y++) {
        if (x === nx && y === ny) continue;
        const f = w.felder[x][y];
        if (!f.mauer && f.scheiben === 0) continue;
        const [lx, ly] = lokal((x - nx) * ZELLE, (y - ny) * ZELLE);
        if (lx < 0 || lx > 160 || Math.abs(ly) > 90) continue; // außerhalb des Lichtkegels
        let punkte: [number, number][];
        if (f.mauer) {
          const h = ZELLE / 2;
          punkte = [[lx - h, ly - h], [lx + h, ly - h], [lx + h, ly + h], [lx - h, ly + h]];
        } else {
          const r = 22 * (ZELLE / 60) + 1; // Außenradius des Zahnrads
          punkte = Array.from({ length: 16 }, (_, i) => [lx + r * Math.cos((i * Math.PI) / 8), ly + r * Math.sin((i * Math.PI) / 8)] as [number, number]);
        }
        // Schatten: Hindernis plus seine Punkte, weit vom Scheinwerfer weg verlängert, als konvexe Hülle
        const weit = punkte.map(([px, py]) => {
          const vx = px - quelle[0];
          const vy = py - quelle[1];
          const l = Math.hypot(vx, vy) || 1;
          return [px + (vx / l) * 400, py + (vy / l) * 400] as [number, number];
        });
        schatten.push(`<polygon points="${huelle([...punkte, ...weit]).map((p) => p.map((z) => z.toFixed(1)).join(",")).join(" ")}" fill="#000"/>`);
      }
    }
    // Licht nur auf der Spielfläche, nicht über den roten Rand hinaus (Fabian 25.10.): die Fläche in Nikis Lage
    const links = -(nx * ZELLE + ZELLE / 2);
    const oben = -(ny * ZELLE + ZELLE / 2);
    const rechts = links + GROESSE * ZELLE;
    const unten = oben + GROESSE * ZELLE;
    const flaeche = [lokal(links, oben), lokal(rechts, oben), lokal(rechts, unten), lokal(links, unten)].map((p) => p.map((z) => z.toFixed(1)).join(",")).join(" ");
    maske.innerHTML = `<polygon points="${flaeche}" fill="#fff"/>${schatten.join("")}`;
  }

  /** Im Dunkeln: Mauern und Münzen in den zwei Feldern vor Niki liegen im Scheinwerferlicht. */
  private strahleAn(w: Welt): void {
    let feld: [number, number] | null = [w.niki.x, w.niki.y];
    for (let i = 0; i < 2 && feld; i++) {
      feld = nachbar(feld[0], feld[1], w.niki.richtung);
      if (!feld) break;
      const zahnrad = this.felder.querySelector(`[data-teil="scheibe-${feld[0]}-${feld[1]}"]`);
      if (zahnrad) {
        // Nur das vordere Zahnrad liegt im Licht, im zweiten Feld nur leicht; dahinter bekommt kaum noch etwas ab.
        // G1 (Fabian 25.10.): wie bei den Mauern nur eine schmale Lichtkante auf der Niki zugewandten Seite, auf die
        // Zahnradform beschnitten (Maske aus einem weißen Klon des Zahnrads; reines SVG, wirkt auch in Safari)
        const g = zahnrad as SVGGElement;
        const box = g.getBBox();
        const id = `zahnradMaske${feld[0]}-${feld[1]}`;
        const klon = g.cloneNode(true) as SVGGElement;
        klon.querySelectorAll("text, ellipse, .glanz, [filter]").forEach((e) => e.remove());
        klon.querySelectorAll("*").forEach((e) => {
          if (e.getAttribute("fill") !== "none") e.setAttribute("fill", "#fff");
          if (e.hasAttribute("stroke")) e.setAttribute("stroke", "#fff");
        });
        g.append(
          svgTeil(`<mask id="${id}" maskUnits="userSpaceOnUse" x="${box.x - 2}" y="${box.y - 2}" width="${box.width + 4}" height="${box.height + 4}">${klon.innerHTML}</mask>
            <rect x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" fill="url(#zahnradLicht${w.niki.richtung})" mask="url(#${id})" opacity="${i === 0 ? 1 : 0.6}" class="mauer-licht"/>`),
        );
        break;
      }
      if (w.felder[feld[0]][feld[1]].mauer) {
        // Die Mauer leuchtet auf der Seite, die Niki zugewandt ist, und wird nach hinten dunkler.
        const nah = i === 0;
        this.felder.querySelector(`[data-teil="mauer-${feld[0]}-${feld[1]}"]`)?.append(
          svgTeil(`<rect x="${X(feld[0])}" y="${X(feld[1])}" width="${ZELLE}" height="${ZELLE}" fill="url(#mauerLicht${w.niki.richtung})" opacity="${nah ? 1 : 0.6}" class="mauer-licht"/>`),
        );
        break; // hinter einer Mauer bleibt es dunkel
      }
    }
  }

  /** Niki prallt gegen eine Mauer (oder den Rand): Risse in der Mauer, Dellen an Niki, etwas Rauch. */
  beschaedige(w: Welt, mauerFeld?: [number, number]): void {
    if (mauerFeld) this.risse.add(mauerFeld.join(","));
    this.figur.classList.add("demoliert");
    this.rauch?.remove();
    const g = el("g", { class: "rauch", transform: `translate(${X(w.niki.x) + ZELLE / 2} ${X(w.niki.y) + ZELLE / 2 - 10})` });
    for (let i = 0; i < 3; i++) {
      const wolke = el("circle", { r: 4 + i, class: "rauchwolke" });
      wolke.style.animationDelay = `${i * 0.5}s`;
      g.append(wolke);
    }
    this.effekte.append(g);
    this.rauch = g;
    this.zeichne(w);
    window.clearTimeout(this.heilTimer);
    this.heilTimer = window.setTimeout(() => this.heile(), 10_000);
  }

  /** Das ganze Spielfeld bebt kurz (beim Anprall). */
  beben(): void {
    this.svg.classList.remove("beben");
    void this.svg.getBoundingClientRect();
    this.svg.classList.add("beben");
    window.setTimeout(() => this.svg.classList.remove("beben"), 600);
  }

  /** Alle Schäden verschwinden wieder. */
  heile(): void {
    window.clearTimeout(this.heilTimer);
    const warBeschaedigt = this.risse.size > 0 || this.figur.classList.contains("demoliert");
    this.risse.clear();
    this.figur.classList.remove("demoliert");
    this.rauch?.remove();
    this.rauch = null;
    if (warBeschaedigt && this.letzteWelt) {
      this.zeichne(this.letzteWelt);
      this.einmal(this.figur, "landen", false);
    }
  }

  /** Niki schläft (Augen zu, langsames Atmen, aufsteigende „Z“) oder wacht wieder auf. */
  schlafen(an: boolean, w: Welt): void {
    this.figur.classList.toggle("schlaeft", an);
    this.schnarchen?.remove();
    this.schnarchen = null;
    if (!an) return;
    const cx = X(w.niki.x) + ZELLE / 2;
    const cy = X(w.niki.y) + ZELLE / 2;
    const g = el("g", { class: "schnarchen", transform: `translate(${cx + 10} ${cy - 14})` });
    for (let i = 0; i < 3; i++) {
      const z = el("text", { class: "zzz" }, "z");
      z.style.animationDelay = `${i * 0.8}s`;
      g.append(z);
    }
    this.effekte.append(g);
    this.schnarchen = g;
  }

  /** Begrüßung: Niki wackelt freundlich hin und her und lacht dabei. */
  winken(): void {
    this.einmal(this.figur, "winken", false);
  }

  /** Ungültiger Klick im Editor: rotes Aufblitzen und Wackeln des Feldes. */
  ungueltig(x: number, y: number): void {
    const r = retro()
      ? svgTeil(`<g class="dos-ungueltig" shape-rendering="crispEdges"><rect x="${X(x)}" y="${X(y)}" width="${ZELLE}" height="${ZELLE}" fill="url(#raster-rot)"/><rect x="${X(x) + 1.5}" y="${X(y) + 1.5}" width="${ZELLE - 3}" height="${ZELLE - 3}" fill="none" stroke="#ff5555" stroke-width="3"/></g>`)
      : el("rect", { x: X(x) + 2, y: X(y) + 2, width: ZELLE - 4, height: ZELLE - 4, rx: 5, class: "ungueltig" });
    this.effekte.append(r);
    window.setTimeout(() => r.remove(), 600);
  }

  /** Niki wurde im Editor versetzt: er landet federnd auf dem neuen Feld. */
  nikiGesetzt(): void {
    this.einmal(this.figur, "landen", false);
  }

  /** Scheinwerfer leuchtet kurz (Einsammeln) oder lang und stark (Ziel) heller auf; sichtbar nur im Dunkelmodus. */
  private leuchte(art: "kurz" | "lang"): void {
    const klasse = `licht-${art}`;
    this.figur.classList.remove("licht-kurz", "licht-lang");
    void this.figur.getBoundingClientRect();
    this.figur.classList.add(klasse);
    window.setTimeout(() => this.figur.classList.remove(klasse), art === "kurz" ? 700 : 2200);
  }

  /** Niki nimmt etwas auf: die Münze springt hoch und verschwindet in Niki, dazu „+1“. */
  aufnehmen(x: number, y: number): void {
    const cx = X(x) + ZELLE / 2;
    const cy = X(y) + ZELLE / 2;
    const g = el("g", { transform: `translate(${cx} ${cy})` });
    const scheibe = el("circle", { r: 12, class: "effekt-scheibe" });
    const text = el("text", { y: -16, class: "effekt-plus" }, "+1");
    g.append(scheibe, text);
    this.effekte.append(g);
    this.einmal(scheibe, "aufnehmen", false);
    this.einmal(text, "aufsteigen", true);
    window.setTimeout(() => g.remove(), 1000);
    this.einmal(this.figur, "schlucken", false);
    this.leuchte("kurz");
  }

  /** Niki fährt gegen eine Mauer oder den Rand: kurzer Stoß nach vorn, Zurückprallen und Wackeln. */
  /** Visier V3 „Abtasten“: das abgefragte Feld blau umrandet, eine Linie fährt von Niki weg darüber.
   *  (fx, fy) Feld, (ux, uy) Richtung von Niki weg; dauer: Stehzeit in ms. Zeigt nicht die Antwort. */
  visier(fx: number, fy: number, ux: number, uy: number, dauer: number): void {
    if (fx < 0 || fy < 0 || fx >= GROESSE || fy >= GROESSE) return;
    const ruhig = document.documentElement.classList.contains("ruhig");
    const cx = X(fx) + ZELLE / 2;
    const cy = X(fy) + ZELLE / 2;
    const hz = ZELLE / 2 - 2;
    const g = el("g", { class: "visier" });
    g.append(el("rect", { x: cx - hz, y: cy - hz, width: 2 * hz, height: 2 * hz, rx: 4, class: "visier-feld" }));
    if (!ruhig) {
      // Linie quer zur Blickrichtung, von der Niki-Seite zur anderen Seite des Felds
      const linie = el("line", { x1: cx - ux * hz - uy * hz, y1: cy - uy * hz - ux * hz, x2: cx - ux * hz + uy * hz, y2: cy - uy * hz + ux * hz, class: "visier-linie" });
      g.append(linie);
      linie.animate([{ transform: "translate(0, 0)", opacity: 1 }, { transform: `translate(${2 * hz * ux}px, ${2 * hz * uy}px)`, opacity: 1, offset: 0.95 }, { transform: `translate(${2 * hz * ux}px, ${2 * hz * uy}px)`, opacity: 0 }], { duration: 600, delay: 80, easing: "ease-in-out", fill: "both" });
    }
    this.effekte.append(g);
    const stehen = Math.max(300, dauer);
    g.animate([{ opacity: 0 }, { opacity: 1, offset: 150 / (stehen + 250) }, { opacity: 1, offset: stehen / (stehen + 250) }, { opacity: 0 }], { duration: stehen + 250, fill: "both" }).onfinish = () => g.remove();
  }

  anstossen(): void {
    this.einmal(this.figur, "anstossen", false);
  }

  /** Aufgabe gelöst: Niki hüpft und wackelt, Sterne fliegen heraus. */
  freuen(x: number, y: number): void {
    const cx = X(x) + ZELLE / 2;
    const cy = X(y) + ZELLE / 2;
    if (retro()) {
      // Retro-DOS: ein Textmodus-Kasten statt Konfetti, ohne Bewegung
      const mitte = BREITE / 2;
      const kasten = svgTeil(`<g class="dos-gewinn"><rect x="${mitte - 150}" y="${mitte - 70}" width="300" height="110" fill="#000" stroke="#55ff55" stroke-width="3"/>
        <rect x="${mitte - 143}" y="${mitte - 63}" width="286" height="96" fill="none" stroke="#55ff55" stroke-width="2"/>
        <text x="${mitte}" y="${mitte - 22}" class="dos-gewinn-titel">GESCHAFFT!</text>
        <text x="${mitte}" y="${mitte + 14}" class="dos-gewinn-zeile">[ OK ]  Niki ist am Ziel</text></g>`);
      this.effekte.append(kasten);
      window.setTimeout(() => kasten.remove(), 3200);
      return;
    }
    this.einmal(this.figur, "freuen", false);
    this.leuchte("lang");
    // Abschlussbild: großes „Geschafft!“ und Konfetti über der Welt
    const mitte = BREITE / 2;
    const text = el("text", { x: mitte, y: mitte - 40, class: "geschafft" }, "Geschafft!");
    this.effekte.append(text);
    window.setTimeout(() => text.remove(), 3200);
    const KONFETTI = ["#d62828", "#1f5fd6", "#ffcc00", "#2a9d4b"];
    for (let i = 0; i < 36; i++) {
      const w = Math.random() * 2 * Math.PI;
      const weit = 60 + Math.random() * 120;
      const stueck = el("rect", { width: 6, height: 11, rx: 1.5, fill: KONFETTI[i % 4], class: "konfetti" });
      stueck.style.setProperty("--start", `translate(${cx}px, ${cy}px)`);
      stueck.style.setProperty("--dx", `${Math.cos(w) * weit}px`);
      stueck.style.setProperty("--dy", `${Math.sin(w) * weit + 60}px`);
      stueck.style.setProperty("--dreh", `${Math.random() * 720 - 360}deg`);
      this.effekte.append(stueck);
      window.setTimeout(() => stueck.remove(), 2200);
    }
    for (let i = 0; i < 16; i++) {
      const w = (i / 16) * 2 * Math.PI;
      const stern = el("polygon", { points: STERN, class: "effekt-stern" });
      const weit = i % 2 ? 46 : 78;
      stern.style.setProperty("--dx", `${Math.cos(w) * weit}px`);
      stern.style.setProperty("--dy", `${Math.sin(w) * weit}px`);
      stern.style.setProperty("--start", `translate(${cx}px, ${cy}px)`);
      stern.style.animationDelay = `${(i % 2) * 120}ms`;
      this.effekte.append(stern);
      this.einmal(stern, "funkeln", true);
    }
  }
}
