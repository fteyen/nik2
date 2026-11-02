// Urkunde zum Ausdrucken, Variante I1 „Platine“ (Fabian 25.10.2026): weißes A4-Blatt mit petrolfarbenem Rahmen und feinen
// Leiterbahnen in den Ecken, Rang-Kasten, Statistik und je Ordner ein Kästchen pro Level. Personenbezogen nur Vorname und Datum.
// Sie wird nur im Browser erzeugt und in einem Fenster in der App gezeigt; gespeichert wird nichts.
import * as konto from "./konto";
import { rang } from "./lesezeichen";
import { ladeAlleInfos, ladeGruppen, type Baustein } from "./levelwahl";
import { freigabe } from "./freigaben";

/** Farben an einer Stelle, damit sie sich leicht tauschen lassen */
export const FARBE = {
  text: "#1b2230",
  petrol: "#0f5c5c",
  leise: "#5a6578",
  gold: "#e0a400",
  goldRand: "#8f6508",
  silber: "#b9c0cc",
  silberRand: "#5f6876",
  geschafft: "#1f8a1f",
  offen: "#c3c9d3",
};

const STUFEN = ["Schrauber", "Programmierer", "Robotik-Profi"];
const SCHWELLE: Record<string, number> = { immer: 0, lehrling: 1, geselle: 2, meister: 3 };

/** Ab welchem Rang die Urkunde freigegeben ist (Werkstatt); null = abgeschaltet */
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
  return { frei: false, hinweis: `Die Urkunde gibt es ab dem Rang ${STUFEN[ab - 1]}.${r.weiter && r.stufe === ab - 1 ? ` ${r.weiter[2]} (jetzt ${r.weiter[0]}).` : ""}` };
}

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

/** Ordner auf der Urkunde (ohne Beispiele und eigene Level) */
const ORDNER = ["AB2", "AB3", "AB4", "AB5", "Labyrinth", "Knobeln"];
const KLASSE = ["", "b", "k", "s", "g"]; // je Zustand: offen, bearbeitet, geschafft, Silber, Gold
// S1 (Fabian 02.11.): Zeichen in den Kästchen, damit der Schwarz-Weiß-Druck eindeutig ist (echte Textknoten, das PDF zeichnet nur Text nach)
const ZEICHEN = ["", "", "✓", "S", "G"];

/** Feine Leiterbahnen in den vier Ecken; unten kürzer, damit sie nicht über Datum und Unterschrift laufen */
function leiterbahnen(W: number, H: number): string {
  let p = "";
  const bahn = (pts: number[][]) => {
    p += `<polyline points="${pts.map((q) => q.join(",")).join(" ")}" fill="none" stroke="${FARBE.petrol}" stroke-width="1.6" opacity=".55"/>`;
    const [ex, ey] = pts[pts.length - 1];
    p += `<circle cx="${ex}" cy="${ey}" r="4" fill="#fff" stroke="${FARBE.petrol}" stroke-width="1.6" opacity=".7"/>`;
  };
  const oben = [[[0, 40], [60, 40], [80, 60], [80, 110]], [[0, 70], [30, 70], [50, 90], [50, 150]], [[40, 0], [40, 25], [110, 25], [130, 45]], [[95, 0], [95, 10], [170, 10]]];
  const unten = [[[40, 0], [40, 25], [110, 25], [130, 45]], [[95, 0], [95, 10], [170, 10]]];
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const ox = sx > 0 ? 0 : W;
    const oy = sy > 0 ? 0 : H;
    for (const l of sy < 0 ? unten : oben) bahn(l.map(([x, y]) => [ox + sx * x, oy + sy * y]));
  }
  return `<svg class="lb" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${p}</svg>`;
}

/** Erzeugt das Blatt der Urkunde (HTML, Aussehen in URKUNDE_CSS in urkundeFenster.ts). */
export async function urkundeBlatt(vorname: string, build: string): Promise<string> {
  const { ordner } = await sammle();
  const s = konto.statistik();
  const { gold, silber } = konto.baender();
  const r = rang(gold, silber);
  const datum = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
  const liste = ORDNER.map((n) => ordner.find((o) => o.name === n)).filter((o): o is Ordner => !!o);
  const geschafft = liste.reduce((n, o) => n + o.z.filter((x) => x >= 2).length, 0);

  const stat = [
    ["Geschaffte Level", zahl(geschafft)],
    ["Gesetzte Blöcke", zahl(s.bloecke)],
    ["Gold", zahl(gold)],
    ["Eingesammelte Zahnräder", zahl(s.zahnraeder)],
    ["Silber", zahl(silber)],
    ["Gefahrene Strecke", `${zahl(s.meter)} m`],
  ]
    .map(([l, w]) => `<div><span class="l">${l}</span><span class="w">${w}</span></div>`)
    .join("");
  const ord = liste
    .map((o) => {
      const ge = o.z.filter((x) => x >= 2).length;
      const prozent = o.z.length ? Math.round((ge / o.z.length) * 100) : 0;
      return `<div class="n">${esc(o.name)}</div><div class="felder">${o.z.map((z) => `<i class="f ${KLASSE[z]}">${ZEICHEN[z]}</i>`).join("")}</div><div class="z">${ge}/${o.z.length} <b>${prozent} %</b></div>`;
    })
    .join("");
  const legende = [["g", "Gold", "G"], ["s", "Silber", "S"], ["k", "geschafft", "✓"], ["b", "bearbeitet", ""], ["", "offen", ""]]
    .map(([k, t, z]) => `<span><i class="f ${k}">${z}</i>${t}</span>`)
    .join("");
  const rangText = r.art ? r.name.toUpperCase() : "NOCH KEIN RANG";
  const rangUnten = r.weiter ? `nächster: ${esc(r.weiter[2])}` : "höchster Rang";

  return `<div class="blatt i1"><div class="innen">${leiterbahnen(726, 1055)}
<div class="kopf"><div class="klein">Niki Neo · Informatik</div><div class="titel">Urkunde</div>
<div>für</div><div class="name">${esc(vorname)}</div><div>für das erfolgreiche Programmieren des Roboters Niki</div>
<div class="rang"><i class="chip"></i><b>${rangText}</b><span>Rang<br>${rangUnten}</span></div></div>
<section><h2>Statistik</h2><div class="stat">${stat}</div></section>
<section><h2>Level nach Ordnern</h2><div class="ord">${ord}</div><div class="legende">${legende}</div></section>
<div class="fuss"><div class="v">${datum}</div><div class="v">Niki Neo ${esc(build)}</div><div>Datum</div><div>Unterschrift</div></div>
</div></div>`;
}
