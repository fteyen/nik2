// Fenster für die Urkunde in der App (der Server erlaubt keine Skripte in fremden Fenstern) mit Drucken,
// „Als PDF herunterladen“ und Schließen. Das PDF schreibt Niki Neo selbst, ohne Bibliothek und ohne Server.
import { FARBE, urkundeBlatt } from "./urkunde";

/** Aussehen des Blatts, nur innerhalb von .urkunde-ebene */
const URKUNDE_CSS = `
.urkunde-ebene { position: fixed; inset: 0; z-index: 1000; background: rgba(20, 28, 40, 0.55); display: flex; flex-direction: column; align-items: center; overflow: auto; }
.urkunde-ebene .u-leiste { position: sticky; top: 0; z-index: 1; display: flex; flex-wrap: wrap; gap: 10px; justify-content: center; padding: 12px 16px; font: 700 15px system-ui, sans-serif; }
.urkunde-ebene .u-leiste button { font: inherit; padding: 10px 18px; min-height: 44px; border-radius: 10px; border: 1px solid #1f5fae; background: #1f5fae; color: #fff; cursor: pointer; }
.urkunde-ebene .u-leiste button.zweit { background: #fff; color: #1f5fae; }
.urkunde-ebene .u-buehne { padding: 0 16px 24px; }
.urkunde-ebene .u-skal { transform-origin: top left; }
.urkunde-ebene .blatt { width: 210mm; height: 297mm; box-sizing: border-box; position: relative; overflow: hidden; background: #fff; color: ${FARBE.text};
  font-family: "IBM Plex Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace; font-size: 8.6pt; line-height: 1.38; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.3); text-align: left; }
.urkunde-ebene .blatt::before, .urkunde-ebene .blatt::after { content: ""; position: absolute; top: 0; bottom: 0; width: 13mm;
  background: radial-gradient(circle at 6.5mm 6.35mm, #fff 0 1.9mm, #c4ccd6 1.9mm 2.15mm, transparent 2.2mm) 0 0 / 13mm 12.7mm repeat-y; border-right: 1px dashed #c4ccd6; }
.urkunde-ebene .blatt::before { left: 0; }
.urkunde-ebene .blatt::after { right: 0; border-right: 0; border-left: 1px dashed #c4ccd6; }
.urkunde-ebene .innen { position: absolute; inset: 17mm 19mm 9mm 19mm; display: flex; flex-direction: column; gap: 3.2mm; }
.urkunde-ebene pre { margin: 0; font: inherit; white-space: pre; }
.urkunde-ebene .fett { font-weight: 700; }
.urkunde-ebene .klein { font-size: 7.4pt; white-space: pre-wrap; }
.urkunde-ebene .zentr { text-align: center; }
.urkunde-ebene .kopf { color: ${FARBE.kopf}; }
.urkunde-ebene .zier { color: ${FARBE.zier}; }
.urkunde-ebene .banner { font-size: 13pt; line-height: 1; font-weight: 700; text-align: center; }
.urkunde-ebene .gross { font-size: 15pt; font-weight: 700; letter-spacing: 0.3em; color: ${FARBE.kopf}; }
.urkunde-ebene .zg { color: ${FARBE.gold}; font-weight: 700; } .urkunde-ebene .zs { color: ${FARBE.silber}; font-weight: 700; } .urkunde-ebene .zp { color: ${FARBE.geschafft}; font-weight: 700; }
.urkunde-ebene .unten { margin-top: auto; padding-bottom: 8mm; }
@media print {
  @page { size: A4; margin: 0; }
  html, body { background: #fff !important; }
  body.urkunde-druck > *:not(.urkunde-ebene) { display: none !important; }
  .urkunde-ebene { position: static; background: none; overflow: visible; display: block; }
  .urkunde-ebene .u-leiste { display: none; }
  .urkunde-ebene .u-buehne { padding: 0; }
  .urkunde-ebene .u-skal { transform: none !important; width: auto !important; height: auto !important; }
  .urkunde-ebene .blatt { box-shadow: none; height: 296.5mm; }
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
    a.href = URL.createObjectURL(new Blob([urkundePdf(skal.querySelector(".innen")!) as Uint8Array<ArrayBuffer>], { type: "application/pdf" }));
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
  passe();
  leiste.querySelector("button")?.focus();
}

// ---------- PDF: eine A4-Seite, Schrift Courier (in jedem PDF-Leser vorhanden), Blockzeichen als Rechtecke ----------

interface Stueck {
  text: string;
  farbe: string;
  fett: boolean;
  groesse: number;
  abstand: number;
}
const MM = 72 / 25.4;
const zahl = (n: number) => n.toFixed(2);
const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${zahl(((n >> 16) & 255) / 255)} ${zahl(((n >> 8) & 255) / 255)} ${zahl((n & 255) / 255)}`;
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
/** „rgb(91, 165, 91)“ oder „#5ba55b“ → „#5ba55b“ */
function farbeVon(css: string, sonst: string): string {
  const m = /rgb\((\d+),\s*(\d+),\s*(\d+)/.exec(css);
  if (m) return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
  return /^#[0-9a-f]{6}$/i.test(css) ? css : sonst;
}

/** Liest die Zeilen des Blatts mit Farben, Fettdruck und Größe aus und schreibt daraus die PDF-Datei. */
export function urkundePdf(innen: Element): Uint8Array<ArrayBuffer> {
  const B = 210 * MM;
  const H = 297 * MM;
  const links = 19 * MM;
  const breite = B - 38 * MM;
  const ops: string[] = [];
  // Lochrand: gestrichelte Linien und Kreise
  ops.push(`${rgb("#c4ccd6")} RG 0.6 w [2 2] 0 d ${zahl(13 * MM)} 0 m ${zahl(13 * MM)} ${zahl(H)} l S ${zahl(B - 13 * MM)} 0 m ${zahl(B - 13 * MM)} ${zahl(H)} l S [] 0 d`);
  const kreis = (cx: number, cy: number, r: number) => {
    const k = 0.5523 * r;
    const p = (x: number, y: number) => `${zahl(x)} ${zahl(y)}`;
    ops.push(
      `${p(cx + r, cy)} m ${p(cx + r, cy + k)} ${p(cx + k, cy + r)} ${p(cx, cy + r)} c ${p(cx - k, cy + r)} ${p(cx - r, cy + k)} ${p(cx - r, cy)} c ` +
        `${p(cx - r, cy - k)} ${p(cx - k, cy - r)} ${p(cx, cy - r)} c ${p(cx + k, cy - r)} ${p(cx + r, cy - k)} ${p(cx + r, cy)} c S`,
    );
  };
  for (let y = 6.35; y < 297; y += 12.7) {
    kreis(6.5 * MM, H - y * MM, 2 * MM);
    kreis(B - 6.5 * MM, H - y * MM, 2 * MM);
  }

  // Blöcke der Seite (je ein <pre>) in Zeilen aus Stücken
  const bloecke = [...innen.children].map((pre) => {
    const k = pre.classList;
    const basis = k.contains("banner") ? 13 : k.contains("klein") ? 7.4 : /11pt/.test(pre.getAttribute("style") ?? "") ? 11 : 8.6;
    const stuecke: Stueck[] = [];
    const lauf = (n: Node, farbe: string, fett: boolean, groesse: number, abstand: number) => {
      if (n.nodeType === Node.TEXT_NODE) {
        stuecke.push({ text: n.textContent ?? "", farbe, fett, groesse, abstand });
        return;
      }
      if (!(n instanceof HTMLElement)) return;
      const c = n.classList;
      let f = n.style.color ? farbeVon(n.style.color, farbe) : farbe;
      if (c.contains("zg")) f = FARBE.gold;
      if (c.contains("zs")) f = FARBE.silber;
      if (c.contains("zp")) f = FARBE.geschafft;
      if (c.contains("kopf") || c.contains("gross")) f = FARBE.kopf;
      if (c.contains("zier")) f = FARBE.zier;
      const g = c.contains("gross") ? 15 : c.contains("klein") ? 7.4 : groesse;
      const fe = fett || ["fett", "gross", "zg", "zs", "zp", "banner"].some((x) => c.contains(x));
      for (const kind of n.childNodes) lauf(kind, f, fe, g, c.contains("gross") ? 0.3 * g : abstand);
    };
    lauf(pre, FARBE.text, false, basis, 0);
    const zeilen: Stueck[][] = [[]];
    for (const s of stuecke) {
      s.text.split("\n").forEach((teil, i) => {
        if (i) zeilen.push([]);
        if (teil) zeilen[zeilen.length - 1].push({ ...s, text: teil });
      });
    }
    // Zeilenumbruch wie pre-wrap
    const umbrochen: Stueck[][] = [];
    for (const z of zeilen) {
      const max = Math.floor(breite / (0.6 * (z[0]?.groesse ?? basis)));
      let rest = z;
      while (rest.reduce((n, s) => n + s.text.length, 0) > max) {
        const vorne: Stueck[] = [];
        const hinten: Stueck[] = [];
        let platz = max;
        for (const s of rest) {
          if (platz <= 0) hinten.push(s);
          else if (s.text.length <= platz) {
            vorne.push(s);
            platz -= s.text.length;
          } else {
            const leer = s.text.lastIndexOf(" ", platz);
            const schnitt = leer > 0 ? leer : platz;
            vorne.push({ ...s, text: s.text.slice(0, schnitt) });
            hinten.push({ ...s, text: s.text.slice(schnitt).replace(/^ /, "") });
            platz = 0;
          }
        }
        umbrochen.push(vorne);
        rest = hinten;
      }
      umbrochen.push(rest);
    }
    return { zeilen: umbrochen, mitte: k.contains("zentr") || k.contains("banner"), unten: k.contains("unten"), lh: k.contains("banner") ? 1 : 1.38, basis };
  });

  type Block = (typeof bloecke)[number];
  const groesste = (z: Stueck[], b: Block) => Math.max(b.basis, ...z.map((s) => s.groesse));
  const hoehe = (z: Stueck[], b: Block) => groesste(z, b) * b.lh;
  const schreibe = (b: Block, start: number) => {
    let y = start;
    for (const z of b.zeilen) {
      const h = hoehe(z, b);
      const g = groesste(z, b);
      const breiteZ = z.reduce((n, s) => n + s.text.length * (0.6 * s.groesse + s.abstand), 0);
      let x = b.mitte ? links + (breite - breiteZ) / 2 : links;
      const grund = H - (y + (h - g) / 2 + g * 0.78);
      for (const s of z) {
        const w = 0.6 * s.groesse + s.abstand;
        let text = "";
        let tx = x;
        const raus = () => {
          if (text) ops.push(`BT /${s.fett ? "F2" : "F1"} ${zahl(s.groesse)} Tf ${zahl(s.abstand)} Tc ${rgb(s.farbe)} rg ${zahl(tx)} ${zahl(grund)} Td (${ansi(text)}) Tj ET`);
          text = "";
        };
        for (const c of s.text) {
          if (c === "█") {
            raus();
            ops.push(`${rgb(s.farbe)} rg ${zahl(x)} ${zahl(H - y - h)} ${zahl(w + 0.05)} ${zahl(h + 0.05)} re f`);
          } else {
            if (!text) tx = x;
            text += c;
          }
          x += w;
        }
        raus();
      }
      y += h;
    }
    return y;
  };
  let y = 17 * MM;
  for (const b of bloecke.filter((b) => !b.unten)) y = schreibe(b, y) + 3.2 * MM;
  for (const b of bloecke.filter((b) => b.unten)) schreibe(b, H - 17 * MM - b.zeilen.reduce((n, z) => n + hoehe(z, b), 0));

  // Datei: Katalog, Seiten, Seite, zwei Schriften, Inhalt
  const inhalt = ops.join("\n");
  const objekte = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${zahl(B)} ${zahl(H)}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>",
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
  datei += `trailer\n<< /Size ${objekte.length + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(datei.length);
  for (let i = 0; i < datei.length; i++) bytes[i] = datei.charCodeAt(i) & 255;
  return bytes;
}
