// Fenster für die Urkunde in der App (der Server erlaubt keine Skripte in fremden Fenstern) mit Drucken,
// „Als PDF herunterladen“ und Schließen. Das PDF schreibt Niki Neo selbst, ohne Bibliothek und ohne Server:
// es zeichnet das Blatt so nach, wie der Browser es anzeigt (Flächen, Rahmen, Linien, Wörter an ihrer Stelle).
import "@fontsource/space-grotesk/latin-500.css";
import "@fontsource/space-grotesk/latin-700.css";
import "@fontsource/ibm-plex-sans/latin-400.css";
import "@fontsource/ibm-plex-sans/latin-600.css";
import "@fontsource/jetbrains-mono/latin-400.css";
import "@fontsource/jetbrains-mono/latin-700.css";
import { FARBE, urkundeBlatt } from "./urkunde";

/** Aussehen des Blatts I1 „Platine“, nur innerhalb von .urkunde-ebene (Maße wie A4 bei 96 dpi: 794 × 1123 px) */
const URKUNDE_CSS = `
.urkunde-ebene { position: fixed; inset: 0; z-index: 1000; background: rgba(20, 28, 40, 0.55); display: flex; flex-direction: column; align-items: center; overflow: auto; }
.urkunde-ebene .u-leiste { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; padding: 12px 16px; font: 700 15px system-ui, sans-serif; }
.urkunde-ebene .u-leiste button { font: inherit; padding: 10px 18px; min-height: 44px; border-radius: 8px; border: 1px solid #1f5fae; background: #1f5fae; color: #fff; cursor: pointer; }
.urkunde-ebene .u-leiste button.zweit { background: #fff; color: #1f5fae; }
.urkunde-ebene .u-buehne { padding: 0 16px 24px; }
.urkunde-ebene .u-skal { transform-origin: top left; }
.urkunde-ebene .blatt { width: 210mm; height: 297mm; box-sizing: border-box; position: relative; overflow: hidden; background: #fff; color: ${FARBE.text}; text-align: left;
  font: 14px/1.5 "IBM Plex Sans", system-ui, sans-serif; font-variant-numeric: tabular-nums; display: flex; flex-direction: column; padding: 34px; box-shadow: 0 12px 32px var(--menue-schatten, rgba(20, 40, 80, 0.3)), 0 2px 6px var(--menue-schatten, rgba(20, 40, 80, 0.3)); }
.urkunde-ebene .innen { flex: 1; min-height: 0; border: 2px solid ${FARBE.petrol}; border-radius: 14px; padding: 46px 50px 32px; display: flex; flex-direction: column; gap: 30px; position: relative; }
.urkunde-ebene svg.lb { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.urkunde-ebene .kopf { text-align: center; }
.urkunde-ebene .klein { font-size: 13px; letter-spacing: 0.3em; text-transform: uppercase; color: ${FARBE.petrol}; font-weight: 600; }
.urkunde-ebene .titel { font: 700 52px/1 "Space Grotesk", sans-serif; letter-spacing: 0.04em; margin: 6px 0 22px; color: ${FARBE.petrol}; }
.urkunde-ebene .name { font: 700 64px/1 "Space Grotesk", sans-serif; color: ${FARBE.text}; margin: 8px 0 10px; overflow-wrap: anywhere; }
.urkunde-ebene .rang { display: inline-flex; align-items: center; gap: 14px; margin-top: 20px; border: 2px solid ${FARBE.petrol}; border-radius: 8px; padding: 8px 20px; }
.urkunde-ebene .rang .chip { width: 34px; height: 34px; box-sizing: border-box; border: 3px solid ${FARBE.petrol}; border-radius: 5px; position: relative; display: inline-block; }
.urkunde-ebene .rang .chip::before { content: ""; position: absolute; inset: 7px; background: ${FARBE.petrol}; border-radius: 2px; }
.urkunde-ebene .rang b { font: 700 26px/1 "Space Grotesk", sans-serif; letter-spacing: 0.06em; color: ${FARBE.petrol}; }
.urkunde-ebene .rang span { font-size: 12px; color: ${FARBE.leise}; text-align: left; line-height: 1.3; }
.urkunde-ebene h2 { margin: 0 0 10px; font: 700 15px/1 "Space Grotesk", sans-serif; letter-spacing: 0.14em; text-transform: uppercase; display: flex; align-items: center; gap: 12px; color: ${FARBE.petrol}; }
.urkunde-ebene h2::after { content: ""; flex: 1; border-top: 1.5px solid currentColor; opacity: 0.35; }
.urkunde-ebene .stat { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); column-gap: 40px; row-gap: 6px; }
.urkunde-ebene .stat div { display: flex; gap: 8px; min-width: 0; border-bottom: 1px dotted #b8c0cc; padding-bottom: 3px; }
.urkunde-ebene .stat .l { flex: 1; }
.urkunde-ebene .stat .w { font: 700 14px "JetBrains Mono", monospace; text-align: right; }
.urkunde-ebene .ord { display: grid; grid-template-columns: 96px 1fr 104px; align-items: center; row-gap: 14px; column-gap: 14px; }
.urkunde-ebene .ord .n { font-weight: 600; color: ${FARBE.petrol}; }
.urkunde-ebene .ord .z { text-align: right; white-space: nowrap; font: 13px "JetBrains Mono", monospace; }
.urkunde-ebene .ord .z b { display: inline-block; min-width: 4.6ch; }
.urkunde-ebene .felder { display: flex; flex-wrap: wrap; gap: 4px; }
.urkunde-ebene .f { width: 19px; height: 19px; box-sizing: border-box; border: 2px solid ${FARBE.offen}; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center;
  font: normal 700 12px/1 "IBM Plex Sans", system-ui, sans-serif; }
.urkunde-ebene .f.g { background: ${FARBE.gold}; border-color: ${FARBE.goldRand}; color: #3a2800; }
.urkunde-ebene .f.s { background: ${FARBE.silber}; border-color: ${FARBE.silberRand}; color: #1b2230; }
.urkunde-ebene .f.k { border-color: ${FARBE.geschafft}; background: #fff; color: ${FARBE.geschafft}; font-size: 13px; }
.urkunde-ebene .f.b { border-color: #666; background: radial-gradient(circle, #666 0 3px, #fff 3.5px); }
.urkunde-ebene .legende { display: flex; gap: 20px; flex-wrap: wrap; font-size: 12.5px; color: #4a5262; align-items: center; margin-top: 14px; }
.urkunde-ebene .legende span { display: inline-flex; gap: 6px; align-items: center; }
.urkunde-ebene .legende .f { width: 17px; height: 17px; font-size: 11px; }
.urkunde-ebene .fuss { margin-top: auto; display: grid; grid-template-columns: 1fr 1fr; column-gap: 40px; font-size: 12px; }
.urkunde-ebene .fuss div { border-top: 1.5px solid ${FARBE.text}; padding-top: 4px; color: ${FARBE.leise}; }
.urkunde-ebene .fuss .v { font: 14px "JetBrains Mono", monospace; color: ${FARBE.text}; margin-bottom: 26px; border: 0; }
@media print {
  @page { size: A4; margin: 0; }
  html, body { background: #fff !important; }
  body.urkunde-druck > *:not(.urkunde-ebene) { display: none !important; }
  .urkunde-ebene { position: static; background: none; overflow: visible; display: block; }
  .urkunde-ebene .u-leiste { display: none; }
  .urkunde-ebene .u-buehne { padding: 0; }
  .urkunde-ebene .u-skal { transform: none !important; width: auto !important; height: auto !important; }
  .urkunde-ebene .blatt { box-shadow: none; height: 296.5mm; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}`;

/** Zeigt die Urkunde als Fenster in der App mit „Drucken“, „Als PDF herunterladen“ und „Schließen“. */
export async function zeigeUrkunde(vorname: string, build: string): Promise<void> {
  const blatt = await urkundeBlatt(vorname, build);
  const stil = document.createElement("style");
  stil.textContent = URKUNDE_CSS;
  const ebene = document.createElement("div");
  ebene.className = "urkunde-ebene";
  ebene.setAttribute("role", "dialog");
  ebene.setAttribute("aria-label", "Urkunde");
  const leiste = document.createElement("div");
  leiste.className = "u-leiste";
  const knopf = (text: string, zweit: boolean, aktion: () => void) => {
    const k = document.createElement("button");
    k.type = "button";
    k.textContent = text;
    if (zweit) k.className = "zweit";
    k.addEventListener("click", aktion);
    leiste.append(k);
  };
  const buehne = document.createElement("div");
  buehne.className = "u-buehne";
  const skal = document.createElement("div");
  skal.className = "u-skal";
  skal.innerHTML = blatt;
  buehne.append(skal);
  ebene.append(leiste, buehne);
  const passe = () => {
    const b = skal.firstElementChild as HTMLElement;
    const k = Math.min(1, (window.innerWidth - 32) / b.offsetWidth);
    skal.style.transform = `scale(${k})`;
    skal.style.width = `${b.offsetWidth * k}px`;
    skal.style.height = `${b.offsetHeight * k}px`;
  };
  const taste = (e: KeyboardEvent) => {
    if (e.key === "Escape") schliessen();
  };
  const schliessen = () => {
    ebene.remove();
    stil.remove();
    window.removeEventListener("resize", passe);
    document.removeEventListener("keydown", taste);
    document.body.classList.remove("urkunde-druck");
  };
  knopf("Drucken", false, () => {
    document.body.classList.add("urkunde-druck");
    window.addEventListener("afterprint", () => document.body.classList.remove("urkunde-druck"), { once: true });
    window.print();
  });
  knopf("Als PDF herunterladen", false, () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([urkundePdf(skal.querySelector(".blatt")!) as Uint8Array<ArrayBuffer>], { type: "application/pdf" }));
    a.download = `Urkunde-${vorname.replace(/[^\p{L}-]/gu, "") || "Niki"}.pdf`;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  knopf("Schließen", true, schliessen);
  ebene.addEventListener("click", (e) => {
    if (e.target === ebene) schliessen();
  });
  document.head.append(stil);
  document.body.append(ebene);
  window.addEventListener("resize", passe);
  document.addEventListener("keydown", taste);
  // erst mit den geladenen Schriften stimmen Zeilen und Breiten
  await document.fonts?.ready;
  passe();
  leiste.querySelector("button")?.focus();
}

// ---------- PDF: eine A4-Seite, nachgezeichnet aus dem angezeigten Blatt ----------
// Schriften: Helvetica für Space Grotesk und IBM Plex Sans, Courier für JetBrains Mono (in jedem PDF-Leser vorhanden).

const MM = 72 / 25.4;
const zahl = (n: number) => n.toFixed(2);
/** CSS-Farbe „rgb(…)“/„rgba(…)“ → [r, g, b, a] (0–1), oder null bei durchsichtig */
function farbe(css: string): [number, number, number, number] | null {
  const m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(css);
  if (!m) return null;
  const a = m[4] === undefined ? 1 : Number(m[4]);
  return a <= 0 ? null : [Number(m[1]) / 255, Number(m[2]) / 255, Number(m[3]) / 255, a];
}
/** Farbe mit Deckkraft auf Weiß gemischt (das Blatt ist weiß) */
const aufWeiss = ([r, g, b, a]: [number, number, number, number], deck = 1) => [r, g, b].map((x) => zahl(1 - (1 - x) * a * deck)).join(" ");
const hex = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map(zahl).join(" ");
};
/** Zeichen in WinAnsi (Windows-1252); was fehlt, wird zu „?“ */
const WIN: Record<string, number> = { "€": 0x80, "‚": 0x82, "„": 0x84, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
const ansi = (t: string) =>
  [...t]
    .map((c) => {
      const code = c.charCodeAt(0);
      const ch = String.fromCharCode(code < 256 ? code : (WIN[c] ?? 63));
      return ch === "(" || ch === ")" || ch === "\\" ? `\\${ch}` : ch;
    })
    .join("");

/** Zeichnet das Blatt als PDF nach: Hintergründe, Rahmen, Leiterbahnen und jedes Wort an seiner Stelle. */
export function urkundePdf(blatt: Element): Uint8Array<ArrayBuffer> {
  const B = 210 * MM;
  const H = 297 * MM;
  const ur = blatt.getBoundingClientRect();
  const f = B / ur.width; // Bildschirm-Pixel (auch verkleinert) → Punkt
  const X = (px: number) => (px - ur.left) * f;
  const Y = (px: number) => H - (px - ur.top) * f;
  const ops: string[] = [];
  /** Rechteck mit runden Ecken als Pfad (x, y oben links in pt, w, h, r) */
  const pfad = (x: number, y: number, w: number, h: number, r: number) => {
    r = Math.min(r, w / 2, h / 2);
    if (r <= 0.1) return `${zahl(x)} ${zahl(y - h)} ${zahl(w)} ${zahl(h)} re`;
    const k = 0.5523 * r;
    const p = (a: number, b: number) => `${zahl(a)} ${zahl(b)}`;
    return (
      `${p(x + r, y)} m ${p(x + w - r, y)} l ${p(x + w - r + k, y)} ${p(x + w, y - r + k)} ${p(x + w, y - r)} c ` +
      `${p(x + w, y - h + r)} l ${p(x + w, y - h + r - k)} ${p(x + w - r + k, y - h)} ${p(x + w - r, y - h)} c ` +
      `${p(x + r, y - h)} l ${p(x + r - k, y - h)} ${p(x, y - h + r - k)} ${p(x, y - h + r)} c ` +
      `${p(x, y - r)} l ${p(x, y - r + k)} ${p(x + r - k, y)} ${p(x + r, y)} c h`
    );
  };
  const kreis = (cx: number, cy: number, r: number) => {
    const k = 0.5523 * r;
    const p = (a: number, b: number) => `${zahl(a)} ${zahl(b)}`;
    return `${p(cx + r, cy)} m ${p(cx + r, cy + k)} ${p(cx + k, cy + r)} ${p(cx, cy + r)} c ${p(cx - k, cy + r)} ${p(cx - r, cy + k)} ${p(cx - r, cy)} c ${p(cx - r, cy - k)} ${p(cx - k, cy - r)} ${p(cx, cy - r)} c ${p(cx + k, cy - r)} ${p(cx + r, cy - k)} ${p(cx + r, cy)} c h`;
  };

  // Flächen und Rahmen aller Elemente (in Dokument-Reihenfolge, also von hinten nach vorn)
  for (const el of [blatt, ...blatt.querySelectorAll("*")]) {
    if (el instanceof SVGElement) continue;
    const st = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const x = X(r.left);
    const y = Y(r.top);
    const w = r.width * f;
    const h = r.height * f;
    const rad = parseFloat(st.borderTopLeftRadius) * f || 0;
    const grund = farbe(st.backgroundColor);
    if (grund && el !== blatt) ops.push(`${aufWeiss(grund)} rg ${pfad(x, y, w, h, rad)} f`);
    const k = el.classList;
    // Kästchen „geschafft“: Haken als Linie (✓ gibt es in WinAnsi nicht), „bearbeitet“: Punkt aus dem Verlauf
    if (k.contains("f") && k.contains("k")) {
      const p = (a: number, b: number) => `${zahl(x + a * w)} ${zahl(y - b * h)}`;
      ops.push(`${hex(FARBE.geschafft)} RG ${zahl(1.6 * f)} w 1 J 1 j ${p(0.26, 0.52)} m ${p(0.43, 0.69)} l ${p(0.75, 0.33)} l S 0 J 0 j`);
    }
    if (k.contains("f") && k.contains("b")) ops.push(`0.4 0.4 0.4 rg ${kreis(x + w / 2, y - h / 2, 3 * f)} f`);
    if (k.contains("chip")) {
      const i = 7 * f;
      ops.push(`${hex(FARBE.petrol)} rg ${pfad(x + i, y - i, w - 2 * i, h - 2 * i, 2 * f)} f`);
    }
    // Rahmen: ringsum gleich → ein (runder) Rahmen, sonst einzelne Seiten als Linien
    const seiten = (["Top", "Right", "Bottom", "Left"] as const).map((s) => ({
      breite: st.getPropertyValue(`border-${s.toLowerCase()}-style`) === "none" ? 0 : parseFloat(st.getPropertyValue(`border-${s.toLowerCase()}-width`)) * f,
      art: st.getPropertyValue(`border-${s.toLowerCase()}-style`),
      farbe: farbe(st.getPropertyValue(`border-${s.toLowerCase()}-color`)),
    }));
    const deck = Number(st.opacity) || 1;
    if (seiten.every((s) => s.breite > 0 && s.farbe) && seiten.every((s) => s.breite === seiten[0].breite)) {
      const b = seiten[0].breite;
      ops.push(`${aufWeiss(seiten[0].farbe!, deck)} RG ${zahl(b)} w ${pfad(x + b / 2, y - b / 2, w - b, h - b, Math.max(0, rad - b / 2))} S`);
    } else {
      const linie = (s: (typeof seiten)[number], x1: number, y1: number, x2: number, y2: number) => {
        if (!s.breite || !s.farbe) return;
        ops.push(`${aufWeiss(s.farbe, deck)} RG ${zahl(s.breite)} w ${s.art === "dotted" ? `[${zahl(s.breite)} ${zahl(2 * s.breite)}] 0 d 1 J` : ""} ${zahl(x1)} ${zahl(y1)} m ${zahl(x2)} ${zahl(y2)} l S [] 0 d 0 J`);
      };
      linie(seiten[0], x, y - seiten[0].breite / 2, x + w, y - seiten[0].breite / 2);
      linie(seiten[2], x, y - h + seiten[2].breite / 2, x + w, y - h + seiten[2].breite / 2);
    }
    // Überschrift: Linie nach dem Text (h2::after)
    if (el.tagName === "H2") {
      const nach = getComputedStyle(el, "::after");
      const c = farbe(st.color);
      const t = document.createRange();
      t.selectNodeContents(el);
      const ende = X(t.getBoundingClientRect().right) + 12 * f;
      if (c) ops.push(`${aufWeiss(c, Number(nach.opacity) || 0.35)} RG ${zahl(1.5 * f)} w ${zahl(ende)} ${zahl(y - h / 2)} m ${zahl(x + w)} ${zahl(y - h / 2)} l S`);
    }
  }

  // Leiterbahnen in den Ecken (SVG mit viewBox, auf die Fläche gestreckt)
  for (const svg of blatt.querySelectorAll<SVGSVGElement>("svg.lb")) {
    const r = svg.getBoundingClientRect();
    const vb = svg.viewBox.baseVal;
    const sx = (r.width * f) / vb.width;
    const sy = (r.height * f) / vb.height;
    const px = (a: number) => X(r.left) + a * sx;
    const py = (b: number) => Y(r.top) - b * sy;
    const linie = farbe(getComputedStyle(svg.querySelector("polyline") ?? svg).stroke) ?? [15 / 255, 92 / 255, 92 / 255, 1];
    for (const pl of svg.querySelectorAll("polyline")) {
      const pts = (pl.getAttribute("points") ?? "").trim().split(/\s+/).map((p) => p.split(",").map(Number));
      ops.push(`${aufWeiss(linie, 0.55)} RG ${zahl(1.6 * sx)} w ${pts.map(([a, b], i) => `${zahl(px(a))} ${zahl(py(b))} ${i ? "l" : "m"}`).join(" ")} S`);
    }
    for (const c of svg.querySelectorAll("circle")) {
      const cx = px(Number(c.getAttribute("cx")));
      const cy = py(Number(c.getAttribute("cy")));
      ops.push(`1 1 1 rg ${aufWeiss(linie, 0.7)} RG ${zahl(1.6 * sx)} w ${kreis(cx, cy, 4 * sx)} B`);
    }
  }

  // Text: jedes Wort an der Stelle, an der der Browser es zeigt
  const lauf = document.createTreeWalker(blatt, NodeFilter.SHOW_TEXT);
  const bereich = document.createRange();
  // Die PDF-Schriften laufen anders als die Bildschirm-Schriften: zu breite Wörter werden auf ihre Breite gestaucht (Tz)
  const mass = document.createElement("canvas").getContext("2d")!;
  const k = ur.width / (blatt as HTMLElement).offsetWidth; // Verkleinerung des Fensters
  for (let n = lauf.nextNode(); n; n = lauf.nextNode()) {
    const text = n.textContent ?? "";
    if (!text.trim() || text.trim() === "✓" || !(n.parentElement instanceof HTMLElement)) continue; // ✓ ist oben als Linie gezeichnet
    const st = getComputedStyle(n.parentElement);
    const familie = st.fontFamily.toLowerCase();
    const fett = Number(st.fontWeight) >= 600 || (familie.includes("space grotesk") && Number(st.fontWeight) >= 500);
    const mono = familie.includes("mono");
    const schrift = mono ? (fett ? "F4" : "F3") : fett ? "F2" : "F1";
    const groesse = parseFloat(st.fontSize) * f;
    const abstand = (parseFloat(st.letterSpacing) || 0) * f;
    const c = farbe(st.color) ?? [0, 0, 0, 1];
    const gross = st.textTransform === "uppercase";
    for (const m of text.matchAll(/\S+/g)) {
      bereich.setStart(n, m.index);
      bereich.setEnd(n, m.index + m[0].length);
      const r = bereich.getBoundingClientRect();
      if (!r.width) continue;
      const wort = gross ? m[0].toLocaleUpperCase("de") : m[0];
      const grund = Y(r.top + r.height / 2) - groesse * 0.35;
      mass.font = `${fett ? "bold " : ""}${parseFloat(st.fontSize) * k}px ${mono ? '"Courier New", Courier' : "Arial, Helvetica"}`;
      const natur = mass.measureText(wort).width + (parseFloat(st.letterSpacing) || 0) * k * wort.length;
      const tz = natur > r.width ? Math.max(50, (r.width / natur) * 100) : 100;
      ops.push(`BT /${schrift} ${zahl(groesse)} Tf ${zahl(abstand)} Tc ${zahl(tz)} Tz ${aufWeiss(c)} rg ${zahl(X(r.left))} ${zahl(grund)} Td (${ansi(wort)}) Tj ET`);
    }
  }

  // Datei: Katalog, Seiten, Seite, vier Schriften, Inhalt
  const inhalt = ops.join("\n");
  const schrift = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objekte = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${zahl(B)} ${zahl(H)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>`,
    schrift("Helvetica"),
    schrift("Helvetica-Bold"),
    schrift("Courier"),
    schrift("Courier-Bold"),
    `<< /Length ${inhalt.length} >>\nstream\n${inhalt}\nendstream`,
    `<< /Title (${ansi("Urkunde Niki Neo")}) /Producer (Niki Neo) >>`,
  ];
  let datei = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const stellen: number[] = [];
  objekte.forEach((o, i) => {
    stellen.push(datei.length);
    datei += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = datei.length;
  datei += `xref\n0 ${objekte.length + 1}\n0000000000 65535 f \n${stellen.map((s) => `${String(s).padStart(10, "0")} 00000 n \n`).join("")}`;
  datei += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R /Info 9 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(datei.length);
  for (let i = 0; i < datei.length; i++) bytes[i] = datei.charCodeAt(i) & 255;
  return bytes;
}
