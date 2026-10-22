// Funkenschweif S2: Belohnung für alle Knobel-Level. Beim Fahren (nicht beim Drehen) sprühen hinter Niki
// glühende Funken und kleine Sterne, in Gold und in der Farbe der Figur. Eigene Ebene zwischen Fahrspur und Figur.

const SVG = "http://www.w3.org/2000/svg";
const TAKT = 45; // ms zwischen zwei Teilchen
const LEBEN = 900; // ms

interface Teilchen {
  el: SVGElement;
  x: number;
  y: number;
  vx: number;
  vy: number;
  geboren: number;
  stern: boolean;
  r: number;
}

/** Leuchtfarbe der Figur auf dunklem Grund */
const DUNKEL: Record<string, string> = { Niki: "#6fa8ff", Flitz: "#ff8f7d", Mimi: "#ffc277" };

/** Mischt eine Farbe mit Weiß (anteil = Anteil Weiß) */
function heller(hex: string, anteil: number): string {
  const n = parseInt(hex.slice(1), 16);
  const k = (v: number) => Math.round(v + (255 - v) * anteil);
  return `rgb(${k((n >> 16) & 255)}, ${k((n >> 8) & 255)}, ${k(n & 255)})`;
}

function sternPfad(r: number): string {
  let d = "";
  for (let i = 0; i < 16; i++) {
    const w = (i * Math.PI) / 8 - Math.PI / 2;
    const rr = i % 2 ? r * 0.32 : r;
    d += `${i ? "L" : "M"}${(rr * Math.cos(w)).toFixed(2)} ${(rr * Math.sin(w)).toFixed(2)}`;
  }
  return d + "Z";
}

export class Funkenschweif {
  private teilchen: Teilchen[] = [];
  private laeuft = false;
  private fahrtBis = 0;
  private naechstes = 0;
  private farbe = "#3a7bf0";
  an = false;

  constructor(
    private ebene: SVGGElement,
    /** liefert Nikis aktuelle Lage während der Fahrt (Mitte und Blickwinkel in Grad) */
    private lage: () => { x: number; y: number; winkel: number } | null,
  ) {}

  /** Farbe der Figur: hell c0, dunkel die Leuchtfarbe */
  setzeFigur(name: string, c0: string, dunkel: boolean): void {
    this.farbe = dunkel ? (DUNKEL[name] ?? heller(c0, 0.25)) : c0;
  }

  /** Niki fährt jetzt dauer ms lang: Funken sprühen. */
  fahre(dauer: number): void {
    if (!this.an || dauer <= 0) return;
    const jetzt = performance.now();
    this.fahrtBis = Math.max(this.fahrtBis, jetzt + dauer);
    if (!this.laeuft) {
      this.laeuft = true;
      this.naechstes = jetzt;
      requestAnimationFrame((t) => this.schritt(t));
    }
  }

  leeren(): void {
    for (const t of this.teilchen) t.el.remove();
    this.teilchen = [];
  }

  private neu(t: number): void {
    const l = this.lage();
    if (!l) return;
    const w = (l.winkel * Math.PI) / 180;
    // 14 Einheiten hinter der Mitte, gestreut um ±5
    const x = l.x - Math.cos(w) * 14 + (Math.random() * 2 - 1) * 5;
    const y = l.y - Math.sin(w) * 14 + (Math.random() * 2 - 1) * 5;
    const richtung = w + Math.PI + (Math.random() * 2 - 1) * 0.7;
    const tempo = 0.012 + Math.random() * 0.02;
    const stern = Math.random() < 0.45;
    const r = 2 + Math.random() * 2.6;
    const el = document.createElementNS(SVG, stern ? "path" : "circle");
    el.setAttribute("fill", Math.random() < 0.4 ? "#ffe27a" : this.farbe);
    if (stern) el.setAttribute("d", sternPfad(r * 1.6));
    else el.setAttribute("r", String(r));
    this.ebene.append(el);
    this.teilchen.push({ el, x, y, vx: Math.cos(richtung) * tempo, vy: Math.sin(richtung) * tempo, geboren: t, stern, r });
  }

  private schritt(t: number): void {
    if (t < this.fahrtBis) {
      while (this.naechstes <= t) {
        this.neu(t);
        this.naechstes += TAKT;
      }
    } else this.naechstes = t;
    this.teilchen = this.teilchen.filter((p) => {
      const alter = t - p.geboren;
      if (alter >= LEBEN) {
        p.el.remove();
        return false;
      }
      const a = alter / LEBEN;
      const deck = a < 0.15 ? a / 0.15 : 1 - (a - 0.15) / 0.85;
      const s = 1 - a * (p.stern ? 0.6 : 0.7); // schrumpfen auf 40 % bzw. 30 %
      const x = p.x + p.vx * alter;
      const y = p.y + p.vy * alter;
      p.el.setAttribute("opacity", deck.toFixed(3));
      p.el.setAttribute("transform", p.stern ? `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(3)})` : `translate(${x.toFixed(2)} ${y.toFixed(2)})`);
      if (!p.stern) p.el.setAttribute("r", (p.r * s).toFixed(2));
      return true;
    });
    if (this.teilchen.length || t < this.fahrtBis) requestAnimationFrame((n) => this.schritt(n));
    else this.laeuft = false;
  }
}
