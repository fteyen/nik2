// Urkunde zum Ausdrucken (Variante U3a mit Überschrift H4c): eine A4-Seite im Stil von Endlospapier, weiß,
// Text schwarz, Überschriften grün und blau wie die Bausteine. Personenbezogen nur Vorname und Datum.
// Sie wird nur im Browser erzeugt und in einem neuen Fenster gezeigt; gespeichert wird nichts.
import * as konto from "./konto";
import { rang } from "./lesezeichen";
import { ladeAlleInfos, ladeGruppen, type Baustein } from "./levelwahl";
import { freigabe } from "./freigaben";

/** Farben an einer Stelle, damit sie sich leicht tauschen lassen */
const FARBE = {
  text: "#1b1b1b",
  kopf: "#3d7d3d",
  zier: "#5b80a5",
  gold: "#3d7d3d",
  silber: "#5b80a5",
  geschafft: "#c27b0e",
  /** Verlauf des Banners „URKUNDE“ von oben nach unten (H4c) */
  banner: ["#5ba55b", "#5ba278", "#5b9a90", "#5b8da0", "#5b80a5"],
};

const STUFEN = ["Lehrling", "Geselle", "Meister"];
const SCHWELLE: Record<string, number> = { immer: 0, lehrling: 1, geselle: 2, meister: 3 };

/** Ab welcher Meisterstufe die Urkunde freigegeben ist (Werkstatt); null = abgeschaltet */
export function urkundeAb(): number | null {
  const f = freigabe().urkunde;
  return f === "aus" ? null : SCHWELLE[f];
}
/** Ob die Urkunde jetzt verfügbar ist, und sonst der Hinweis, was noch fehlt */
export function urkundeFrei(): { frei: boolean; hinweis: string } {
  const ab = urkundeAb();
  if (ab === null) return { frei: false, hinweis: "Die Urkunde ist abgeschaltet." };
  const { gold, silber } = konto.baender();
  const r = rang(gold, silber);
  if (r.stufe >= ab) return { frei: true, hinweis: "" };
  return { frei: false, hinweis: `Die Urkunde gibt es ab der Meisterstufe ${STUFEN[ab - 1]}.${r.weiter && r.stufe === ab - 1 ? ` ${r.weiter[2]} (jetzt ${r.weiter[0]}).` : ""}` };
}

const FONT: Record<string, string[]> = {
  U: ["#   #", "#   #", "#   #", "#   #", " ### "],
  R: ["#### ", "#   #", "#### ", "#  # ", "#   #"],
  K: ["#   #", "#  # ", "###  ", "#  # ", "#   #"],
  N: ["#   #", "##  #", "# # #", "#  ##", "#   #"],
  D: ["#### ", "#   #", "#   #", "#   #", "#### "],
  E: ["#####", "#    ", "#### ", "#    ", "#####"],
};
const banner = (w: string) =>
  [0, 1, 2, 3, 4].map((r) => `<span style="color:${FARBE.banner[r]}">${[...w].map((c) => FONT[c][r].replace(/#/g, "█")).join("  ")}</span>`).join("\n");

const pad = (s: string | number, n: number) => String(s).padEnd(n);
const lpad = (s: string | number, n: number) => String(s).padStart(n);
const balken = (a: number, b: number, l = 20) => `[${"#".repeat(b ? Math.round((a / b) * l) : 0).padEnd(l, "-")}]`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const zahl = (n: number) => n.toLocaleString("de-DE");

/** Zustand je Level: 0 nicht begonnen, 1 bearbeitet, 2 geschafft, 3 Silber, 4 Gold */
type Zustand = 0 | 1 | 2 | 3 | 4;
interface Ordner {
  name: string;
  z: Zustand[];
}

async function sammle(): Promise<{ ordner: Ordner[]; bausteine: Set<Baustein> }> {
  const [gruppen, infos] = await Promise.all([ladeGruppen(), ladeAlleInfos()]);
  const lz = konto.alleLesezeichen();
  const geschafft = new Set(konto.statistik().level);
  const bausteine = new Set<Baustein>();
  const ordner = gruppen.map((g) => ({
    name: g.name,
    z: g.levels.map((l): Zustand => {
      const e = lz[l.pfad];
      const z: Zustand = e?.p === "gold" ? 4 : e?.p === "silber" ? 3 : e?.g || geschafft.has(l.pfad) ? 2 : e?.b ? 1 : 0;
      if (z >= 2) for (const b of infos[l.pfad]?.bausteine ?? []) bausteine.add(b);
      return z;
    }),
  }));
  return { ordner, bausteine };
}

/** Erzeugt die Urkunde als vollständige HTML-Seite. */
export async function urkundeHtml(vorname: string, build: string): Promise<string> {
  const { ordner, bausteine } = await sammle();
  const s = konto.statistik();
  const { gold, silber } = konto.baender();
  const r = rang(gold, silber);
  const goldMax = await fetch(`${import.meta.env.BASE_URL}levels/gold.json`)
    .then((a) => (a.ok ? a.json() : {}))
    .then((d: { grenzen?: Record<string, number> }) => Object.keys(d.grenzen ?? {}).length)
    .catch(() => 0);
  const datum = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const min = Math.round(s.sekunden / 60);
  const zeit = min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;
  const km = (s.meter / 1000).toLocaleString("de-DE", { maximumFractionDigits: 1 });

  const zaehl = (o: Ordner) => ({ n: o.z.length, ge: o.z.filter((x) => x >= 2).length, si: o.z.filter((x) => x === 3).length, go: o.z.filter((x) => x === 4).length });
  const summe = ordner.map(zaehl).reduce((a, b) => ({ n: a.n + b.n, ge: a.ge + b.ge, si: a.si + b.si, go: a.go + b.go }), { n: 0, ge: 0, si: 0, go: 0 });

  const tabelle =
    `${pad("ORDNER", 11)} ${lpad("LEVEL", 5)} ${lpad("GESCHAFFT", 10)} ${lpad("SILBER", 7)} ${lpad("GOLD", 5)}\n` +
    ordner
      .map((o) => {
        const z = zaehl(o);
        return `${pad(esc(o.name), 11)} ${lpad(z.n, 5)} ${lpad(z.ge, 10)} ${lpad(z.si, 7)} ${lpad(z.go, 5)}  ${balken(z.ge, z.n)}`;
      })
      .join("\n") +
    `\n${"-".repeat(68)}\n${pad("GESAMT", 11)} ${lpad(summe.n, 5)} ${lpad(summe.ge, 10)} ${lpad(summe.si, 7)} ${lpad(summe.go, 5)}  ${balken(summe.ge, summe.n)}`;
  const statistik = `${tabelle}

Zahnräder gesammelt ${lpad(zahl(s.zahnraeder), 6)}     Strecke gefahren ${lpad(`${km} km`, 8)}
Blöcke gesetzt      ${lpad(zahl(s.bloecke), 6)}     Lernzeit         ${lpad(zeit, 8)}`;

  // nur begonnene Level: geschaffte farbig und fett, nur bearbeitete schwarz mit ~
  const ZEICHEN = ["", "~", "+", "S", "G"];
  const KLASSE = ["", "", "zp", "zs", "zg"];
  const gitter = (o: Ordner, breit = 11) => {
    const e: string[] = [];
    o.z.forEach((z, i) => {
      if (!z) return;
      const t = lpad(i + 1, 2) + ZEICHEN[z];
      e.push(z >= 2 ? `<span class="${KLASSE[z]}">${t}</span>` : t);
    });
    if (!e.length) return "–";
    return e.map((t, k) => t + ((k + 1) % breit === 0 && k < e.length - 1 ? `\n${" ".repeat(12)}` : " ")).join("");
  };
  const level = ordner.map((o) => `${pad(esc(o.name), 11)} ${gitter(o)}`).join("\n");

  const NAMEN: Record<Baustein, string> = {
    Zählschleife: "Zählschleife (wiederhole)",
    Wiederholschleife: "Wiederholschleife (solange)",
    Abfragen: "Abfragen",
    Verzweigungen: "Verzweigungen",
    "Eigene Anweisungen": "eigene Anweisungen",
  };
  const bau = (Object.keys(NAMEN) as Baustein[]).filter((b) => bausteine.has(b)).map((b) => NAMEN[b]);
  const bauText = bau.length ? bau.join(" · ") : "Anweisungen";

  const nr = r.stufe;
  const kaestchen = STUFEN.map((n, i) => `[${i < nr ? "x" : " "}] ${n}`).join("   ");
  const stufe = nr ? `Meisterstufe:  &gt;&gt;&gt; <span class="fett">${r.name.toUpperCase()}</span> &lt;&lt;&lt;   (Stufe ${nr} von 3)` : "Meisterstufe:  noch keine";
  const zier = ".-".repeat(38) + ".";

  const blatt = `<div class="blatt"><div class="innen">
<pre class="klein zier">${zier}</pre>
<pre class="banner">${banner("URKUNDE")}</pre>
<pre class="klein zier">${zier}</pre>
<pre class="zentr" style="font-size:11pt">
für

<span class="gross">${esc(vorname.toLocaleUpperCase("de"))}</span>

hat den Roboter Niki erfolgreich programmiert.
${stufe}

${kaestchen}

Gold    ${balken(summe.go, goldMax || summe.go || 1, 30)}  ${summe.go}${goldMax ? ` von ${goldMax}` : ""}
Ziel    ${balken(summe.ge, summe.n, 30)}  ${summe.ge} von ${summe.n}
</pre>
<pre class="fett kopf">=== STATISTIK ======================================================</pre>
<pre>${statistik}</pre>
<pre class="fett kopf">=== BEARBEITETE LEVEL ==============================================</pre>
<pre>${level}</pre>
<pre class="klein">Zeichen:  <span class="zg">G</span> Gold   <span class="zs">S</span> Silber   <span class="zp">+</span> geschafft   ~ bearbeitet, noch nicht geschafft   (nicht begonnene Level sind nicht aufgeführt)
Geschafft = Ziel erreicht. Silber gibt es fürs Erreichen des Ziels.
Gold = Ziel erreicht mit höchstens der vorgegebenen Zahl an Blöcken und mindestens einer Schleife (in AB5 dazu eine eigene Anweisung).
Bausteine in den geschafften Leveln: ${bauText}.</pre>
<pre class="unten">Lehrkraft: ______________________________     Datum: ______________
<span class="klein">Niki Neo ${esc(build)} · ${datum} · erstellt ohne Speichern weiterer Daten</span></pre>
</div></div>`;

  return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Urkunde ${esc(vorname)}</title><style>
@page { size: A4; margin: 0; }
html, body { margin: 0; background: #e9edf3; }
.leiste { display: flex; gap: 10px; justify-content: center; padding: 12px 16px; font: 700 15px system-ui, sans-serif; }
.leiste button { font: inherit; padding: 10px 18px; min-height: 44px; border-radius: 10px; border: 1px solid #1f5fae; background: #1f5fae; color: #fff; cursor: pointer; }
.leiste button.zweit { background: #fff; color: #1f5fae; }
.buehne { display: flex; justify-content: center; padding: 0 0 24px; }
.skal { transform-origin: top center; }
.blatt { width: 210mm; height: 297mm; box-sizing: border-box; position: relative; overflow: hidden; background: #fff; color: ${FARBE.text};
  font-family: "IBM Plex Mono", Consolas, Menlo, "DejaVu Sans Mono", "Courier New", monospace; font-size: 8.6pt; line-height: 1.38; box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18); }
/* Führungslochrand links und rechts, auf weißem Papier nur als feine Kreise */
.blatt::before, .blatt::after { content: ""; position: absolute; top: 0; bottom: 0; width: 13mm;
  background: radial-gradient(circle at 6.5mm 6.35mm, #fff 0 1.9mm, #c4ccd6 1.9mm 2.15mm, transparent 2.2mm) 0 0 / 13mm 12.7mm repeat-y; border-right: 1px dashed #c4ccd6; }
.blatt::before { left: 0; }
.blatt::after { right: 0; border-right: 0; border-left: 1px dashed #c4ccd6; }
.innen { position: absolute; inset: 17mm 19mm 9mm 19mm; display: flex; flex-direction: column; gap: 3.2mm; }
pre { margin: 0; font: inherit; white-space: pre; }
.fett { font-weight: 700; }
.klein { font-size: 7.4pt; white-space: pre-wrap; }
.zentr { text-align: center; }
.kopf { color: ${FARBE.kopf}; }
.zier { color: ${FARBE.zier}; }
.banner { font-size: 13pt; line-height: 1; font-weight: 700; text-align: center; }
.gross { font-size: 15pt; font-weight: 700; letter-spacing: 0.3em; color: ${FARBE.kopf}; }
.zg { color: ${FARBE.gold}; font-weight: 700; } .zs { color: ${FARBE.silber}; font-weight: 700; } .zp { color: ${FARBE.geschafft}; font-weight: 700; }
.unten { margin-top: auto; padding-bottom: 8mm; }
@media print {
  html, body { background: #fff; }
  .leiste { display: none; }
  .buehne { padding: 0; display: block; }
  .skal { transform: none !important; height: auto !important; }
  .blatt { box-shadow: none; height: 296.5mm; }
}
</style></head><body>
<div class="leiste"><button type="button" onclick="print()">Drucken</button><button type="button" class="zweit" onclick="close()">Schließen</button></div>
<div class="buehne"><div class="skal">${blatt}</div></div>
<script>
function passe(){var s=document.querySelector(".skal"),b=s.firstElementChild,k=Math.min(1,(innerWidth-24)/b.offsetWidth);s.style.transform="scale("+k+")";s.style.height=b.offsetHeight*k+"px"}
addEventListener("resize",passe);passe();
</script>
</body></html>`;
}

/** Öffnet die Urkunde in einem neuen Fenster (dort mit „Drucken“). Gibt false zurück, wenn der Browser das Fenster blockiert. */
export function zeigeUrkunde(vorname: string, build: string): boolean {
  const fenster = window.open("", "_blank");
  if (!fenster) return false;
  fenster.document.write('<!doctype html><meta charset="utf-8"><title>Urkunde</title><p style="font:16px system-ui;padding:20px">Die Urkunde wird erstellt …</p>');
  void urkundeHtml(vorname, build).then((html) => {
    fenster.document.open();
    fenster.document.write(html);
    fenster.document.close();
  });
  return true;
}
