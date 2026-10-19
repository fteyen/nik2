// Zeichnet die Welt als SVG.
import { GROESSE, type Welt } from "./world";

const ZELLE = 40;
const NS = "http://www.w3.org/2000/svg";

function el(tag: string, attrs: Record<string, string | number>, text?: string): SVGElement {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}

/** Ziegelmauer: rote Steine mit grauen Fugen, versetzt in zwei Reihen pro Feld. */
function ziegelMuster(): SVGElement {
  const defs = el("defs", {});
  const muster = el("pattern", { id: "ziegel", width: ZELLE, height: ZELLE / 2, patternUnits: "userSpaceOnUse" });
  muster.append(el("rect", { width: ZELLE, height: ZELLE / 2, fill: "var(--mauer)" }));
  const h = ZELLE / 4;
  muster.append(
    el("path", {
      d: `M0 ${h} H${ZELLE} M0 ${2 * h} H${ZELLE} M${ZELLE / 2} 0 V${h} M0 ${h} V${2 * h} M${ZELLE} ${h} V${2 * h}`,
      stroke: "var(--fuge)",
      "stroke-width": 2,
    }),
  );
  defs.append(muster);
  return defs;
}

/** Rote Stecknadel als Zielmarkierung, Spitze unten in der Feldmitte. */
function zielNadel(cx: number, py: number): SVGElement {
  const g = el("g", { class: "ziel" });
  const r = ZELLE * 0.22;
  const kopf = py + ZELLE * 0.35;
  g.append(el("path", { d: `M${cx} ${py + ZELLE * 0.9} L${cx - r * 0.9} ${kopf + r * 0.45} A${r} ${r} 0 1 1 ${cx + r * 0.9} ${kopf + r * 0.45} Z` }));
  g.append(el("circle", { cx, cy: kopf, r: r * 0.4, fill: "#000" }));
  return g;
}

export function zeichneWelt(svg: SVGSVGElement, w: Welt): void {
  svg.setAttribute("viewBox", `0 0 ${GROESSE * ZELLE} ${GROESSE * ZELLE}`);
  svg.replaceChildren(ziegelMuster());
  for (let x = 0; x < GROESSE; x++) {
    for (let y = 0; y < GROESSE; y++) {
      const f = w.felder[x][y];
      const px = x * ZELLE;
      const py = y * ZELLE;
      const g = el("g", { "data-x": x, "data-y": y });
      g.append(el("rect", { x: px, y: py, width: ZELLE, height: ZELLE, class: f.mauer ? "mauer" : "feld" }));
      if (f.ziel) g.append(zielNadel(px + ZELLE / 2, py));
      if (f.scheiben > 0) {
        g.append(el("circle", { cx: px + ZELLE / 2, cy: py + ZELLE / 2, r: ZELLE * 0.3, class: "scheibe" }));
        g.append(el("text", { x: px + ZELLE / 2, y: py + ZELLE / 2, class: "anzahl" }, String(f.scheiben)));
      }
      svg.append(g);
    }
  }
  // Niki: Körper mit Nase in Blickrichtung (0 Osten, 1 Norden, …), Drehung gegen den Uhrzeigersinn.
  const { x, y, richtung } = w.niki;
  const cx = x * ZELLE + ZELLE / 2;
  const cy = y * ZELLE + ZELLE / 2;
  const niki = el("g", { class: "niki", transform: `translate(${cx} ${cy}) rotate(${-90 * richtung})` });
  niki.append(el("rect", { x: -13, y: -13, width: 26, height: 26, rx: 6, class: "niki-koerper" }));
  niki.append(el("polygon", { points: "13,-7 20,0 13,7", class: "niki-nase" }));
  niki.append(el("circle", { cx: 5, cy: -6, r: 3, class: "niki-auge" }));
  niki.append(el("circle", { cx: 5, cy: 6, r: 3, class: "niki-auge" }));
  svg.append(niki);
}

export const ZELLGROESSE = ZELLE;
