// Wegpunkte (im Dateiformat das Feld „pilz“): Kontroll-LEDs, rot blinkend, grün nach dem Betreten,
// gemeinsames Aufleuchten, wenn alle grün sind; aus nach Mauerstoß oder Stopp. Vorlage W1.

export const MAX_WEGPUNKTE = 8;

/** Laufzeit-Zustand (wird nie gespeichert; beim Laden und Zurücksetzen sind alle rot). */
export interface WegpunktZustand {
  gruen: Set<string>;
  aus: boolean;
  alle: boolean;
  /** gerade grün geworden (für das Aufploppen) */
  neu?: string;
  /** gerade erloschen (kurzes Aufblitzen) */
  ausNeu?: boolean;
}

let nummer = 0;
/** Farben der roten Lampe (hell, mittel, dunkel); im DOS-Stil Magenta */
let ledRot: [string, string, string] = ["#ffb3b3", "#e23b3b", "#9b1515"];
/** Kontrast (DOS-Palette): Wegpunkte wie bisher mit Hof; Hell und Dunkel: Kachel im eigenen Feld (S2, einheitlich mit dem Ziel) */
let dosStil = false;
/** Kachel im eigenen Feld (Hell und Dunkel, Fabian 25.10.): rot = noch nicht erreicht, grün = erreicht; gleich wie beim Ziel (view.ts) */
export function kachel(x: number, y: number, farbe: string, klasse: string): string {
  return `<rect class="${klasse}" x="${x + 1.5}" y="${y + 1.5}" width="37" height="37" rx="4" fill="${farbe}" fill-opacity=".15" stroke="${farbe}" stroke-width="1" stroke-opacity=".4"/>`;
}
export function setzeLedFarbe(dos: boolean): void {
  dosStil = dos;
  ledRot = dos ? ["#ffaaff", "#ff55ff", "#aa00aa"] : ["#ffb3b3", "#e23b3b", "#9b1515"];
}
const zahnradPfad = (z: number, ro: number, ri: number): string => {
  let s = "";
  const st = (2 * Math.PI) / z;
  for (let i = 0; i < z; i++) {
    const a = i * st - Math.PI / 2;
    [
      [a, ri],
      [a + 0.15 * st, ro],
      [a + 0.5 * st, ro],
      [a + 0.65 * st, ri],
    ].forEach(([b, r], j) => (s += (i || j ? "L" : "M") + (r * Math.cos(b)).toFixed(2) + " " + (r * Math.sin(b)).toFixed(2)));
  }
  return s + "Z";
};

/** Eine LED in der Zelle mit linker oberer Ecke (a, b); belegt = Zahnrad darauf, dann klein oben links. */
export function led(a: number, b: number, belegt: boolean, dunkel: boolean): string {
  const sc = belegt ? 0.5 : 1;
  const ox = belegt ? a - 1 : a;
  const oy = belegt ? b - 1 : b;
  const id = `wp${nummer++}`;
  // S2: in Hell und Dunkel die Lampen ohne Hof, dafür eine Kachel im Feld; nichts leuchtet über das eigene Feld hinaus
  const lampe = (k: string, d: string, kl: string) => `<g class="${kl}">${dosStil ? `<circle cx="20" cy="20" r="17" fill="url(#${id}${k}s)"/>` : ""}
   <circle cx="20" cy="20" r="8.5" fill="url(#${id}${k})" stroke="${d}" stroke-width="1.2"/>
   <circle cx="20" cy="20" r="3.4" fill="#fff" opacity=".55"/>
   <ellipse cx="17" cy="16.6" rx="3.2" ry="2" fill="#fff" opacity=".9" transform="rotate(-35 17 16.6)"/></g>`;
  const verlaeufe = (
    [
      ["r", ...ledRot],
      ["g", "#c4ffd2", "#2fbf55", "#14652a"],
    ] as const
  )
    .map(
      ([k, h, m, d]) =>
        `<radialGradient id="${id}${k}s"><stop offset=".35" stop-color="${m}" stop-opacity=".55"/><stop offset="1" stop-color="${m}" stop-opacity="0"/></radialGradient><radialGradient id="${id}${k}" cx=".45" cy=".42" r=".65"><stop offset="0" stop-color="${h}"/><stop offset=".6" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></radialGradient>`,
    )
    .join("");
  const versatz = (((a * 7 + b * 3) % 47) / 10).toFixed(1);
  const feldGruen = dosStil ? "" : kachel(a, b, "#e23b3b", "rt") + kachel(a, b, "#2fbf55", "gr");
  return `<defs>${verlaeufe}<radialGradient id="${id}o" cx=".45" cy=".42" r=".7"><stop offset="0" stop-color="#9aa3b2"/><stop offset=".55" stop-color="#5b6474"/><stop offset="1" stop-color="#2f3542"/></radialGradient></defs>
  ${feldGruen}<g transform="translate(${ox} ${oy}) scale(${sc})">
   ${dosStil ? `<circle class="glanz lgl" cx="20" cy="20" r="26" fill="#7dff9a" opacity="0" style="filter:blur(5px)"/>` : ""}
   ${lampe("r", ledRot[2], "rt blink")}<g class="off"><circle cx="20" cy="20" r="8.5" fill="url(#${id}o)" stroke="${dunkel ? "#151b28" : "#3b4250"}" stroke-width="1.2"/><ellipse cx="17" cy="16.6" rx="3.2" ry="2" fill="#fff" opacity=".35" transform="rotate(-35 17 16.6)"/></g>${lampe("g", "#14652a", "gr pop")}<g class="blitz" style="animation-delay:-${versatz}s"><circle cx="20" cy="20" r="14" fill="#eaffef" opacity=".55" style="filter:blur(3px)"/><circle cx="20" cy="20" r="7" fill="#fff"/></g>
  </g>`;
}

/** Steht Niki auf dem Wegpunkt (N2): statt der LED ein Lichtschein unter ihm; cx, cy = Zellmitte. */
export function scheinUnterNiki(cx: number, cy: number): string {
  const id = `wn${nummer++}`;
  const teil = (k: string, m: string, h: string, kl: string) =>
    `<g class="${kl}"><radialGradient id="${id}${k}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="24"><stop offset=".45" stop-color="${m}" stop-opacity=".85"/><stop offset="1" stop-color="${m}" stop-opacity="0"/></radialGradient><circle cx="${cx}" cy="${cy}" r="24" fill="url(#${id}${k})"/><rect x="${cx - 16}" y="${cy - 17}" width="30" height="34" rx="9" fill="${h}" opacity=".9" style="filter:blur(2px)"/></g>`;
  // S2: in Hell und Dunkel nur die Kachel unter Niki, ohne Hof
  if (!dosStil) return `${kachel(cx - 20, cy - 20, "#e23b3b", "rt")}<g class="gr unter-pop">${kachel(cx - 20, cy - 20, "#2fbf55", "")}</g>`;
  return teil("r", "#e23b3b", "#ffb3b3", "rt blink") + teil("g", "#2fbf55", "#c4ffd2", "gr unter-pop");
}

/** Schwacher Lichtschein auf Mauern und Zahnrädern in den 8 Nachbarfeldern; ziele: Rechtecke bzw. Zahnräder dort. */
export function schein(cx: number, cy: number, ziele: string[], dunkel: boolean): string {
  if (!ziele.length || !dosStil) return ""; // Hell und Dunkel: kein Schein auf Nachbarfelder (S2)
  const id = `ws${nummer++}`;
  const verlauf = (k: string, c: string) =>
    `<radialGradient id="${id}${k}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="58"><stop offset=".3" stop-color="${c}" stop-opacity="${dunkel ? 0.38 : 0.34}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  return `<defs>${verlauf("r", "#ffb3a6")}${verlauf("g", "#a8ffbe")}</defs><g class="rt blink" fill="url(#${id}r)">${ziele.join("")}</g><g class="gr" fill="url(#${id}g)">${ziele.join("")}</g>`;
}
export const scheinMauer = (a: number, b: number) => `<rect x="${a + 1}" y="${b + 1}" width="38" height="38" rx="3"/>`;
export const scheinZahnrad = (a: number, b: number) => `<path d="${zahnradPfad(10, 14, 11.5)}" transform="translate(${a + 20} ${b + 20})"/>`;
