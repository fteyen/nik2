// Zeichnet die Welt als SVG im Stil „Klassisch klar“ (Farben des Originals, neu gezeichnet).
import { GROESSE, type Welt } from "./world";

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

const DEFS = `<pattern id="ziegel" width="20" height="10" patternUnits="userSpaceOnUse">
  <rect width="20" height="10" fill="#b8322a"/>
  <path d="M0 .5H20M0 5.5H20M10 0V5M0 5V10M20 5V10" stroke="#ecd9c6" stroke-width="1.2"/>
</pattern>`;

/** Niki mit Blick nach Osten; gedreht wird die umgebende Gruppe. */
const NIKI = `<ellipse cx="1" cy="2" rx="18" ry="17" fill="#000" opacity=".15"/>
  <rect x="-13" y="-19" width="22" height="6" rx="2" fill="#2b3340"/>
  <rect x="-13" y="13" width="22" height="6" rx="2" fill="#2b3340"/>
  <rect x="-16" y="-15" width="29" height="30" rx="7" fill="#1f5fd6" stroke="#0f2f6e" stroke-width="2"/>
  <rect x="-12" y="-11" width="9" height="4" rx="2" fill="#fff" opacity=".35"/>
  <rect x="2" y="-11" width="9" height="22" rx="3" fill="#fff"/>
  <g class="niki-augen">
    <circle cx="8" cy="-5" r="2.8" fill="#0f2f6e"/>
    <circle cx="8" cy="5" r="2.8" fill="#0f2f6e"/>
  </g>
  <path d="M14 -7 L22 0 L14 7 Z" fill="#ffcc00" stroke="#0f2f6e" stroke-width="1.5" stroke-linejoin="round"/>`;

const X = (x: number) => RAND + x * ZELLE;

/** CSS-Klassen der einmaligen Animationen (siehe style.css). */
const EFFEKTE = ["aufnehmen", "aufsteigen", "schlucken", "freuen", "funkeln", "anstossen"];

/** Fünfzackiger Stern um den Ursprung. */
const STERN = Array.from({ length: 10 }, (_, i) => {
  const r = i % 2 ? 3 : 7;
  const w = -Math.PI / 2 + (i * Math.PI) / 5;
  return `${(r * Math.cos(w)).toFixed(1)},${(r * Math.sin(w)).toFixed(1)}`;
}).join(" ");

function mauer(x: number, y: number): string {
  return `<rect x="${X(x) + 1}" y="${X(y) + 1}" width="38" height="38" fill="url(#ziegel)" stroke="#7d1d17"/>`;
}

function markierung(x: number, y: number, n: number): string {
  return `<circle cx="${X(x) + 20}" cy="${X(y) + 20}" r="12" fill="#2a6fdb" stroke="#173f86" stroke-width="2"/>
    <text x="${X(x) + 20}" y="${X(y) + 25}" class="anzahl">${n}</text>`;
}

function ziel(x: number, y: number): string {
  return `<line x1="${X(x) + 20}" y1="${X(y) + 33}" x2="${X(x) + 20}" y2="${X(y) + 14}" stroke="#555" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="${X(x) + 20}" cy="${X(y) + 13}" r="8" fill="#d62828" stroke="#8a1515" stroke-width="1.5"/>
    <circle cx="${X(x) + 17}" cy="${X(y) + 10}" r="2.5" fill="#fff" opacity=".8"/>`;
}

function gitter(): string {
  let s = "";
  const ende = RAND + GROESSE * ZELLE;
  for (let i = 0; i <= GROESSE; i++) {
    s += `<line x1="${X(i)}" y1="${RAND}" x2="${X(i)}" y2="${ende}"/><line x1="${RAND}" y1="${X(i)}" x2="${ende}" y2="${X(i)}"/>`;
  }
  return `<g class="gitter">${s}</g>`;
}

/** Zeichnet die Welt. Niki bleibt dasselbe Element, damit Fahren und Drehen weich animiert werden. */
export class WeltAnsicht {
  private felder: SVGElement;
  private effekte: SVGElement;
  private niki: SVGElement;
  private figur: SVGElement;
  private winkel = 0;
  private letzteRichtung = 0;

  constructor(private svg: SVGSVGElement) {
    svg.setAttribute("viewBox", `0 0 ${BREITE} ${BREITE}`);
    this.felder = el("g");
    this.effekte = el("g");
    this.figur = svgTeil(NIKI);
    this.figur.classList.add("niki-figur");
    this.niki = el("g", { class: "niki" });
    this.niki.append(this.figur);
    // Jeder Niki blinzelt in einem etwas anderen Takt.
    this.niki.style.setProperty("--blinzel-versatz", `${-Math.random() * 4}s`);
    const rahmen = `<rect x="${RAND - 5}" y="${RAND - 5}" width="${GROESSE * ZELLE + 10}" height="${GROESSE * ZELLE + 10}" rx="4" class="rahmen"/>`;
    svg.replaceChildren(svgTeil(`<defs>${DEFS}</defs><rect x="${RAND}" y="${RAND}" width="${GROESSE * ZELLE}" height="${GROESSE * ZELLE}" class="boden"/>${gitter()}`), this.felder, svgTeil(rahmen), this.effekte, this.niki);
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
    let s = "";
    for (let x = 0; x < GROESSE; x++) {
      for (let y = 0; y < GROESSE; y++) {
        const f = w.felder[x][y];
        if (f.mauer) s += mauer(x, y);
        if (f.ziel) s += ziel(x, y);
        if (f.scheiben > 0) s += markierung(x, y, f.scheiben);
      }
    }
    this.felder.innerHTML = s;

    // Drehung immer auf dem kürzeren Weg, auch von Süden nach Osten.
    const { x, y, richtung } = w.niki;
    let delta = ((richtung - this.letzteRichtung) % 4 + 4) % 4;
    if (delta === 3) delta = -1;
    this.winkel -= 90 * delta;
    this.letzteRichtung = richtung;
    this.niki.style.transitionDuration = `${dauer}ms`;
    this.niki.style.transform = `translate(${X(x) + ZELLE / 2}px, ${X(y) + ZELLE / 2}px) rotate(${this.winkel}deg)`;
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

  /** Niki nimmt etwas auf: die Scheibe springt hoch und verschwindet in Niki, dazu „+1“. */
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
  }

  /** Niki fährt gegen eine Mauer oder den Rand: kurzer Stoß nach vorn, Zurückprallen und Wackeln. */
  anstossen(): void {
    this.einmal(this.figur, "anstossen", false);
  }

  /** Aufgabe gelöst: Niki hüpft und wackelt, Sterne fliegen heraus. */
  freuen(x: number, y: number): void {
    const cx = X(x) + ZELLE / 2;
    const cy = X(y) + ZELLE / 2;
    this.einmal(this.figur, "freuen", false);
    for (let i = 0; i < 8; i++) {
      const w = (i / 8) * 2 * Math.PI;
      const stern = el("polygon", { points: STERN, class: "effekt-stern" });
      stern.style.setProperty("--dx", `${Math.cos(w) * 46}px`);
      stern.style.setProperty("--dy", `${Math.sin(w) * 46}px`);
      stern.style.setProperty("--start", `translate(${cx}px, ${cy}px)`);
      stern.style.animationDelay = `${(i % 2) * 120}ms`;
      this.effekte.append(stern);
      this.einmal(stern, "funkeln", true);
    }
  }
}
