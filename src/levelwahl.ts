// Auswahlbildschirm für die mitgelieferten Level (public/levels), mit Vorschaubild je Level.
import { bausteineVon, type Baustein, type GoldRegeln } from "./bausteine";
import { weltBild } from "./view";
import { alleLesezeichen, angemeldet, baender, bestzeit, type Lesezeichen } from "./konto";
import { band, beschreibung, istGeschafft, miniBand } from "./lesezeichen";
import { langerDruck, zeigeBlase } from "./druck";
import { leseWeltDatei } from "./worldFile";
import { ordnerGesperrt } from "./freigaben";

interface LevelEintrag {
  titel: string;
  pfad: string;
}

interface LevelIndex {
  gruppen: { name: string; levels: LevelEintrag[] }[];
}

const BASIS = `${import.meta.env.BASE_URL}levels/`;
/** an jede Level-Datei: nach einem neuen Build lädt der Browser sie frisch */
export const FRISCH = `?v=${__BUILDZEIT__}`;

let index: Promise<LevelIndex> | null = null;
let letzteGruppe = "";
const dateien = new Map<string, Promise<string>>();

/** Pfade der mitgelieferten Level, die Silber und Gold geben und für Statistik, Rang und Kranz zählen (ohne die Beispiele) */
export async function vorgegebenePfade(): Promise<Set<string>> {
  return new Set((await ladeIndex()).gruppen.filter((g) => g.name !== "Beispiele").flatMap((g) => g.levels.map((l) => l.pfad)));
}
/** Knobeln ist verhüllt, bis der Rang Programmierer erreicht ist (15 Gold). */
const KNOBEL_GOLD = 15;
const knobelFehlt = () => Math.max(0, KNOBEL_GOLD - baender().gold);
/** G6: wie viel Gold für Knobeln noch fehlt (0 = frei) */
export const knobelGoldFehlt = (): number => knobelFehlt();
/** Retro-DOS (Darstellung „Kontrast“): ohne Schloss-Bildzeichen */
// D1 (Fabian 02.11.): im DOS-Stil ein Pixel-Schloss statt 🔒 (Bügel grau, Körper gelb, Schlüsselloch in der Flächenfarbe); beide Fassungen
// stehen im Dokument, das CSS zeigt je nach Darstellung die passende
const SCHLOSS_RASTER = ["...####...", "..#....#..", "..#....#..", "..#....#..", ".########.", ".########.", ".###..###.", ".###..###.", ".####.###.", ".########.", ".########."];
function pixelSchloss(klasse: string, loch: string): string {
  const rechtecke = SCHLOSS_RASTER.flatMap((zeile, y) =>
    [...zeile].map((z, x) => (z === "#" ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${y < 4 ? "#aaaaaa" : "#ffff55"}"/>` : "")),
  ).join("");
  return `<svg class="${klasse}" viewBox="0 0 10 11" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="4" width="8" height="7" fill="${loch}"/>${rechtecke}</svg>`;
}
/** 🔒 bzw. im DOS-Stil das kleine Pixel-Schloss, als HTML */
const SCHLOSS_KLEIN = `<span class="schloss-bunt" aria-hidden="true">🔒 </span><span class="schloss-dos" aria-hidden="true">${pixelSchloss("pixel-schloss", "#00004a")}</span>`;
const schloss = (): HTMLElement => Object.assign(document.createElement("span"), { className: "schloss", innerHTML: SCHLOSS_KLEIN });
const SCHLOSS = `<svg class="karte-schloss" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7.5a5 5 0 0 1 10 0V10" fill="none" stroke="#8f6508" stroke-width="2.6" stroke-linecap="round"/><path d="M7 10V7.5a5 5 0 0 1 10 0V10" fill="none" stroke="#f2c23a" stroke-width="1.4" stroke-linecap="round"/><rect x="4.5" y="10" width="15" height="11" rx="2.5" fill="#f2c23a" stroke="#8f6508" stroke-width="1.2"/><circle cx="12" cy="14.6" r="1.6" fill="#8f6508"/><path d="M12 15.5v2.6" stroke="#8f6508" stroke-width="1.6" stroke-linecap="round"/></svg>`;

/** Pfade der Knobel-Level (für die Belohnung Funkenschweif) */
export async function ladeKnobelPfade(): Promise<string[]> {
  return (await ladeIndex()).gruppen.find((g) => g.name === "Knobeln")?.levels.map((l) => l.pfad) ?? [];
}
function ladeIndex(): Promise<LevelIndex> {
  index ??= fetch(`${BASIS}index.json${FRISCH}`).then((a) => (a.ok ? a.json() : Promise.reject(new Error(String(a.status)))));
  return index;
}

/** Zusatzangaben zu einem Level aus public/levels/level-info.json (die Level-Dateien bleiben unverändert). */
export interface LevelInfo {
  aufgabe: string;
  ziel: string;
  /** empfohlene Bausteine laut Anleitung; leer = nur Anweisungen */
  bausteine: Baustein[];
  idee?: string;
  /** N3 (Fabian 25.11.): Tipp für die Karte „Noch nicht geschafft“; Blöcke in [[…]] */
  tipp?: string;
  quelle: "belegt" | "abgeleitet" | "unklar";
}
export type { Baustein };

let infos: Promise<Record<string, LevelInfo>> | null = null;
/** Level, in denen es Gold gibt (gold.json „grenzen“); in den anderen ist Silber das Höchste (M3) */
let mitGold = new Set<string>();
/** Level-Infos; die Bausteine kommen, wo es Gold-Bedingungen gibt, aus gold.json (bausteine.ts) */
function ladeInfos(): Promise<Record<string, LevelInfo>> {
  infos ??= Promise.all([
    fetch(`${BASIS}level-info.json${FRISCH}`)
      .then((a) => (a.ok ? a.json() : { level: {} }))
      .then((d: { level: Record<string, LevelInfo> }) => d.level)
      .catch(() => ({}) as Record<string, LevelInfo>),
    fetch(`${BASIS}gold.json${FRISCH}`)
      .then((a) => (a.ok ? a.json() : {}))
      .catch(() => ({})) as Promise<GoldRegeln>,
  ]).then(([level, g]) => {
    mitGold = new Set(Object.keys((g as { grenzen?: Record<string, number> }).grenzen ?? {}));
    for (const [pfad, info] of Object.entries(level)) info.bausteine = bausteineVon(pfad, g, info.bausteine);
    return level;
  });
  return infos;
}
export async function ladeLevelInfo(pfad: string): Promise<LevelInfo | null> {
  return (await ladeInfos())[pfad] ?? null;
}

/** Filter-Schilder in den Farben der Blockly-Kategorien; "Anweisungen" steht für Level, die nur Anweisungen brauchen.
 *  Ein Level, ein Baustein (Fabian 03.11.): jedes Level steht nur unter seinem höchsten Baustein, wie die Kapitel im Heft
 *  aufeinander aufbauen; „Schleife in Schleife“ und „und/oder“ zählen zur Wiederholschleife und stehen nur als Kürzel auf der Karte. */
type Filter = Baustein | "Anweisungen";
const FILTER: { wert: Filter; klasse: string }[] = [
  { wert: "Anweisungen", klasse: "anweisungen" },
  { wert: "Zählschleife", klasse: "schleifen" },
  { wert: "Wiederholschleife", klasse: "schleifen" },
  { wert: "Verzweigungen", klasse: "verzweigungen" },
  { wert: "Eigene Anweisungen", klasse: "eigene" },
];
const KLASSE: Record<Filter, string> = { Anweisungen: "anweisungen", Abfragen: "abfragen", Verzweigungen: "verzweigungen", Zählschleife: "schleifen", Wiederholschleife: "schleifen", "Schleife in Schleife": "schleifen", "und/oder": "abfragen", "Eigene Anweisungen": "eigene" };
const klasseVon = (wert: Filter) => KLASSE[wert];
/** Kürzel der Bausteine auf den Karten, angelehnt an die Kurzschrift */
const KUERZEL: Record<Filter, string> = { Anweisungen: "Anw", Abfragen: "?", Verzweigungen: "falls", Zählschleife: "wh", Wiederholschleife: "whs", "Schleife in Schleife": "wh²", "und/oder": "und", "Eigene Anweisungen": "eA" };
/** Der höchste Baustein eines Levels: eigene Anweisungen > Verzweigungen > Wiederholschleife > Zählschleife > nur Anweisungen */
function stufe(b: Baustein[]): Filter {
  for (const f of ["Eigene Anweisungen", "Verzweigungen", "Wiederholschleife", "Zählschleife"] as const) if (b.includes(f)) return f;
  return b.includes("Schleife in Schleife") || b.includes("und/oder") ? "Wiederholschleife" : "Anweisungen";
}
const aktiveFilter = new Set<Filter>();
/** Lesezeichen-Filter (Fabian 03.11.): „Stand“ ist immer genau einer (alle, offen, geschafft, Silber, Gold),
 *  „Merken“ lässt sich dazunehmen, z. B. gemerkt und noch offen. */
type Stand = "alle" | "offen" | "g" | "silber" | "gold";
let stand: Stand = "alle";
let nurGemerkt = false;
const lzAktiv = () => stand !== "alle" || nurGemerkt;
function passtLz(l: Lesezeichen | undefined): boolean {
  if (nurGemerkt && !l?.l) return false;
  return stand === "alle" ? true : stand === "offen" ? !istGeschafft(l) : stand === "g" ? istGeschafft(l) : l?.p === stand;
}
function passt(info: LevelInfo | undefined, pfad = ""): boolean {
  if (lzAktiv() && !passtLz(alleLesezeichen()[pfad])) return false;
  if (!aktiveFilter.size) return true;
  if (!info) return false;
  return aktiveFilter.has(stufe(info.bausteine));
}
function schild(text: string, klasse: string): HTMLSpanElement {
  const s = document.createElement("span");
  s.className = `baustein-schild ${klasse}`;
  s.textContent = text;
  return s;
}

/** Lädt eine Level-Datei (einmal je Sitzung). */
export function ladeLevelText(pfad: string): Promise<string> {
  if (!dateien.has(pfad)) {
    dateien.set(
      pfad,
      fetch(BASIS + pfad.split("/").map(encodeURIComponent).join("/") + FRISCH).then((a) =>
        a.ok ? a.text() : Promise.reject(new Error(String(a.status))),
      ),
    );
  }
  return dateien.get(pfad)!;
}

/** Zeigt den Auswahlbildschirm; gewaehlt bekommt Text und Dateinamen des gewählten Levels. */
/** Ordner, aus dem zuletzt ein Level geöffnet wurde (nur in diesem Browser) */
const ORDNER_SCHLUESSEL = "niki.levelordner";
function merkeOrdner(name: string): void {
  try {
    localStorage.setItem(ORDNER_SCHLUESSEL, name);
  } catch {
    /* ohne Speicher startet die Auswahl bei AB2 */
  }
}
function leseOrdner(): string | null {
  try {
    return localStorage.getItem(ORDNER_SCHLUESSEL);
  } catch {
    return null;
  }
}
/** L2 (Fabian 25.11.): das zuletzt geöffnete Level, in der Auswahl blau umrandet und ins Bild gescrollt */
const ZULETZT_SCHLUESSEL = "niki.levelzuletzt";
function leseZuletzt(): string | null {
  try {
    return localStorage.getItem(ZULETZT_SCHLUESSEL);
  } catch {
    return null;
  }
}
/** Merkt Level und Ordner, sobald ein mitgeliefertes Level geöffnet wird (aus der Auswahl oder mit „Nächstes Level“) */
export async function merkeLevel(pfad: string): Promise<void> {
  const gruppe = (await ladeIndex().catch(() => null))?.gruppen.find((g) => g.levels.some((l) => l.pfad === pfad));
  if (!gruppe) return;
  merkeOrdner(gruppe.name);
  try {
    localStorage.setItem(ZULETZT_SCHLUESSEL, pfad);
  } catch {
    /* ohne Speicher keine Markierung */
  }
}
export async function zeigeLevelwahl(gewaehlt: (text: string, name: string, pfad: string) => void, gruppe?: string): Promise<void> {
  const dialog = document.getElementById("levelwahl") as HTMLDialogElement;
  const reiter = dialog.querySelector(".reiter")!;
  const raster = dialog.querySelector(".levelraster")!;
  const filterLeiste = dialog.querySelector(".levelfilter")!;
  dialog.showModal();

  let daten: LevelIndex;
  let info: Record<string, LevelInfo>;
  try {
    [daten, info] = await Promise.all([ladeIndex(), ladeInfos()]);
  } catch {
    raster.textContent = "Die Levelliste konnte nicht geladen werden.";
    return;
  }

  const zeigeGruppe = (name: string) => {
    letzteGruppe = name;
    for (const knopf of reiter.querySelectorAll<HTMLButtonElement>("button")) knopf.setAttribute("aria-selected", String(knopf.dataset.gruppe === name));
    raster.replaceChildren();
    const zuletzt = leseZuletzt();
    const passende = (daten.gruppen.find((g) => g.name === name)?.levels ?? []).filter((l) => passt(info[l.pfad], l.pfad));
    // Knobeln: verhüllt bis Programmierer; beim ersten Öffnen danach ploppen die Karten einmal golden auf
    const fehlt = name === "Knobeln" ? knobelFehlt() : 0;
    // von der Werkstatt gesperrt (für alle Benutzer)
    const vorher = ordnerGesperrt(name);
    if (vorher) {
      const leiste = document.createElement("div");
      leiste.className = "knobel-sperre";
      leiste.append(schloss(), "Von deiner Lehrkraft noch nicht freigegeben.");
      raster.append(leiste);
    }
    const freiSchluessel = `niki.knobeln.frei.${angemeldet()?.name ?? "geraet"}`;
    let aufploppen = false;
    if (name === "Knobeln" && !vorher) {
      if (fehlt) {
        const leiste = document.createElement("div");
        leiste.className = "knobel-sperre";
        const text = document.createElement("span");
        text.append(schloss(), "Ab Rang Programmierer (15 Gold) wählbar · noch ", Object.assign(document.createElement("b"), { textContent: `${fehlt} Gold` }));
        const balken = document.createElement("span");
        balken.className = "knobel-balken";
        const fuell = document.createElement("span");
        fuell.style.width = `${((KNOBEL_GOLD - fehlt) / KNOBEL_GOLD) * 100}%`;
        balken.append(fuell);
        const zahl = Object.assign(document.createElement("span"), { className: "knobel-zahl", textContent: `${KNOBEL_GOLD - fehlt}/${KNOBEL_GOLD}` });
        leiste.append(text, balken, zahl);
        raster.append(leiste);
      } else {
        try {
          aufploppen = !localStorage.getItem(freiSchluessel);
          if (aufploppen) localStorage.setItem(freiSchluessel, "1");
        } catch {
          aufploppen = false;
        }
      }
    }
    if (!passende.length) {
      const leer = document.createElement("p");
      leer.className = "levelleer";
      // groß und orange mit Warnsymbol, damit man den leeren Ordner nicht übersieht
      leer.innerHTML = `<svg class="levelleer-sym" viewBox="-12 -12 24 24" width="30" height="30" aria-hidden="true"><path d="M0 -9.5L10 8.5H-10Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M0 -3V2.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cy="5.6" r="1.4" fill="#fff"/></svg><span></span>`;
      leer.querySelector("span")!.textContent = lzAktiv() ? "In diesem Ordner passt kein Level zu diesen Lesezeichen." : "In diesem Ordner gibt es kein Level mit diesen Bausteinen.";
      raster.append(leer);
    }
    for (const level of passende) {
      const karte = document.createElement("button");
      karte.className = "levelkarte";
      karte.type = "button";
      const bild = document.createElement("div");
      bild.className = "levelbild";
      const unter = document.createElement("span");
      unter.textContent = level.titel;
      // Empfohlene Bausteine: farbige Kreise mit Kürzel unter dem Titel (der volle Name steht im Tooltip)
      const bausteine = document.createElement("span");
      bausteine.className = "karte-bausteine";
      const empfohlen = info[level.pfad]?.bausteine;
      if (empfohlen) {
        const liste: Filter[] = empfohlen.length ? empfohlen : ["Anweisungen"];
        bausteine.append(...liste.map((b) => {
          const k = schild(KUERZEL[b], `kreis ${klasseVon(b)}`);
          k.title = b === "Anweisungen" ? "nur Anweisungen" : b;
          return k;
        }));
        karte.title = `Empfohlene Bausteine: ${empfohlen.length ? empfohlen.join(", ") : "nur Anweisungen"}`;
      }
      karte.append(bild, unter, bausteine);
      // Gesetzte Lesezeichen oben rechts an der Karte
      const lz = alleLesezeichen()[level.pfad];
      // K2 (Fabian 25.11.): geschafft, Silber und Gold als runder Stempel unten rechts im Levelbild (der höchste Stand zählt),
      // das Levelbild wird blasser; nur „Merken“ bleibt als Band oben rechts. DOS: eckiger Stempel [√] [S] [G].
      if (lz && (lz.g || lz.l || lz.p)) {
        const dunkel = document.documentElement.dataset.thema === "dunkel";
        if (lz.l) {
          const baender = document.createElement("span");
          baender.className = "karte-lz";
          baender.innerHTML = band("l", true, 26, 26, dunkel, 18) + '<span class="lz-dos" aria-hidden="true">[!]</span>';
          karte.append(baender);
        }
        const stand = lz.p === "gold" ? "gold" : lz.p === "silber" ? "silber" : istGeschafft(lz) ? "geschafft" : "";
        if (stand) {
          const stempel = document.createElement("span");
          // M3 (Fabian 25.11.): wo es kein Gold gibt, ist Silber das Höchste: Pille „S ✓“
          const max = stand === "silber" && !mitGold.has(level.pfad);
          stempel.className = `karte-stempel stempel-${stand}${max ? " stempel-max" : ""}`;
          stempel.setAttribute("aria-hidden", "true");
          stempel.innerHTML = `<span class="st-bunt">${stand === "gold" ? "G" : max ? "S ✓" : stand === "silber" ? "S" : "✓"}</span><span class="st-dos">${stand === "gold" ? "[G]" : max ? "[S√]" : stand === "silber" ? "[S]" : "[√]"}</span>`;
          if (max) karte.title = ["Silber ist hier das Höchste", karte.title].filter(Boolean).join(" · ");
          bild.append(stempel);
          // nur ausgegraut, wenn das Höchste erreicht ist: Gold, oder Silber wo es kein Gold gibt (Fabian 25.11.)
          if (stand === "gold" || max) karte.classList.add("ist-maximal");
        }
        karte.title = [beschreibung(lz), karte.title].filter(Boolean).join(" · ");
      }
      if (level.pfad === zuletzt) {
        karte.classList.add("zuletzt");
        karte.title = ["Zuletzt geöffnet", karte.title].filter(Boolean).join(" · ");
      }
      if (fehlt || vorher) {
        // verhüllt: sichtbar, aber nicht wählbar
        const grund = vorher ? "noch nicht freigegeben" : `noch ${fehlt} Gold`;
        karte.classList.add("verhuellt");
        karte.setAttribute("aria-disabled", "true");
        karte.title = `Noch verschlossen: ${grund}`;
        karte.setAttribute("aria-label", `${level.titel}: noch verschlossen, ${grund}`);
        bild.insertAdjacentHTML("beforeend", SCHLOSS + pixelSchloss("karte-schloss-dos", "#000033"));
      } else if (aufploppen) {
        karte.classList.add("ploppt-auf");
        karte.style.animationDelay = `${raster.querySelectorAll(".levelkarte").length * 90}ms`;
      }
      raster.append(karte);
      ladeLevelText(level.pfad)
        .then((text) => bild.append(weltBild(leseWeltDatei(text).welt)))
        .catch(() => (bild.textContent = "?"));
      if (fehlt || vorher) continue;
      langerDruck(karte, {
        aktion: () => {
          const i = info[level.pfad];
          const zeit = bestzeit(level.pfad);
          const teile = [level.titel, i?.ziel ? `Ziel: ${i.ziel}` : "", zeit !== undefined ? `Deine Bestzeit: ${(zeit / 1000).toFixed(3).replace(".", ",")} s` : ""];
          zeigeBlase(karte, teile.filter(Boolean).join("\n"), 4000);
        },
      });
      karte.addEventListener("click", async () => {
        const name = level.pfad.split("/").pop()!;
        gewaehlt(await ladeLevelText(level.pfad), name, level.pfad);
        dialog.close();
      });
    }
  };

  // L2: das zuletzt geöffnete Level ins Bild holen
  const zeigeGruppeUndZuletzt = (name: string) => {
    zeigeGruppe(name);
    raster.querySelector(".levelkarte.zuletzt")?.scrollIntoView({ block: "nearest" });
    stelleOffenKnopf(name);
  };
  // L4 (Fabian 25.11.): „Nächstes offenes Level“ öffnet das erste Level im Ordner, das noch nicht geschafft ist
  const offenKnopf = document.createElement("button");
  offenKnopf.type = "button";
  offenKnopf.className = "offen-knopf";
  let offenesLevel: LevelEintrag | undefined;
  const stelleOffenKnopf = (name: string) => {
    const levels = daten.gruppen.find((g) => g.name === name)?.levels ?? [];
    const zu = ordnerGesperrt(name) || (name === "Knobeln" && knobelFehlt() > 0);
    offenesLevel = zu ? undefined : levels.find((l) => !istGeschafft(alleLesezeichen()[l.pfad]));
    offenKnopf.hidden = zu || !levels.length;
    offenKnopf.disabled = !offenesLevel;
    offenKnopf.textContent = offenesLevel ? `Nächstes offenes Level: ${offenesLevel.titel} →` : "Alles geschafft ✓";
    offenKnopf.title = offenesLevel ? "Öffnet das erste Level in diesem Ordner, das du noch nicht geschafft hast" : "In diesem Ordner hast du alle Level geschafft";
  };
  offenKnopf.addEventListener("click", async () => {
    if (!offenesLevel) return;
    const l = offenesLevel;
    gewaehlt(await ladeLevelText(l.pfad), l.pfad.split("/").pop()!, l.pfad);
    dialog.close();
  });

  // Reiter zeigen bei aktivem Filter die Anzahl passender Level.
  const beschrifteReiter = () => {
    for (const knopf of reiter.querySelectorAll<HTMLButtonElement>("button")) {
      const g = daten.gruppen.find((gr) => gr.name === knopf.dataset.gruppe)!;
      const n = g.levels.filter((l) => passt(info[l.pfad], l.pfad)).length;
      const gefiltert = aktiveFilter.size > 0 || lzAktiv();
      const alle = alleLesezeichen();
      const fertig = g.levels.filter((l) => istGeschafft(alle[l.pfad])).length;
      // F1 (Fabian 02.11.): Name mit Ordnersymbol (per CSS), darunter klein der Fortschritt geschafft/gesamt
      const kopf = document.createElement("span");
      kopf.className = "r-kopf";
      kopf.textContent = gefiltert ? `${g.name} (${n})` : g.name;
      if ((g.name === "Knobeln" && knobelFehlt()) || ordnerGesperrt(g.name)) kopf.append(" ", schloss());
      knopf.replaceChildren(kopf);
      if (g.levels.length) {
        const klein = document.createElement("small");
        klein.textContent = `${fertig}/${g.levels.length}`;
        knopf.append(" ", klein);
      }
      knopf.classList.toggle("ohne-treffer", gefiltert && n === 0);
    }
  };
  // Reihenfolge der Reiter wie im Index, nur „Beispiele“ immer zuletzt (Fabian 02.11.)
  const reihenfolge = [...daten.gruppen.filter((g) => g.name !== "Beispiele"), ...daten.gruppen.filter((g) => g.name === "Beispiele")];
  reiter.replaceChildren(
    ...reihenfolge.map((g) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.setAttribute("role", "tab");
      knopf.dataset.gruppe = g.name;
      knopf.textContent = g.name;
      knopf.addEventListener("click", () => zeigeGruppeUndZuletzt(g.name));
      return knopf;
    }),
  );
  const label = document.createElement("span");
  label.className = "levelfilter-label";
  label.textContent = "Bausteine:";
  // „alle“ vorne wie beim Stand (Fabian 03.11.): immer genau ein Schild gewählt, „alle“ = kein Filter
  const istAn = (wert: string) => (wert === "alle" ? !aktiveFilter.size : aktiveFilter.has(wert as Filter));
  filterLeiste.replaceChildren(
    label,
    ...[{ wert: "alle", klasse: "alle" }, ...FILTER].map(({ wert, klasse }) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.className = `baustein-schild filter ${klasse}`;
      knopf.textContent = wert === "Anweisungen" ? "nur Anweisungen" : wert;
      knopf.dataset.wert = wert;
      knopf.setAttribute("aria-pressed", String(istAn(wert)));
      knopf.addEventListener("click", () => {
        // ein zweiter Klick auf den gewählten Filter führt zurück zu „alle“
        const war = istAn(wert);
        aktiveFilter.clear();
        if (!war && wert !== "alle") aktiveFilter.add(wert as Filter);
        for (const k of filterLeiste.querySelectorAll<HTMLButtonElement>("button.filter")) k.setAttribute("aria-pressed", String(istAn(k.dataset.wert!)));
        beschrifteReiter();
        zeigeGruppe(letzteGruppe);
      });
      return knopf;
    }),
  );
  // Zweite Filterzeile: Lesezeichen
  let lzLeiste = dialog.querySelector<HTMLDivElement>(".lz-filter");
  if (!lzLeiste) {
    lzLeiste = document.createElement("div");
    lzLeiste.className = "levelfilter lz-filter";
    lzLeiste.setAttribute("role", "group");
    lzLeiste.setAttribute("aria-label", "Nach Lesezeichen filtern");
    filterLeiste.after(lzLeiste);
  }
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const lzTitel = document.createElement("span");
  lzTitel.className = "levelfilter-label";
  lzTitel.textContent = "Stand:";
  // gleiche Schilder (.f-lz) wie bisher, damit Größe und Abstände in Hell, Dunkel und DOS gleich bleiben
  const lzKnopf = (wert: string, bild: string, text: string, an: () => boolean, klick: () => void) => {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = `f-lz f-lz-${wert}`;
    knopf.dataset.wert = wert;
    knopf.innerHTML = `${bild}<span>${text}</span>`;
    knopf.setAttribute("aria-pressed", String(an()));
    knopf.addEventListener("click", () => {
      klick();
      for (const k of lzLeiste!.querySelectorAll<HTMLButtonElement>("button.f-lz"))
        k.setAttribute("aria-pressed", String(k.dataset.wert === "l" ? nurGemerkt : k.dataset.wert === stand));
      beschrifteReiter();
      zeigeGruppe(letzteGruppe);
    });
    return knopf;
  };
  const trenner = document.createElement("span");
  trenner.className = "lz-trenner";
  trenner.setAttribute("aria-hidden", "true");
  lzLeiste.replaceChildren(
    lzTitel,
    // Stand: immer genau einer; „alle“ ist der Ausgangszustand
    ...([
      ["alle", "", "alle"],
      ["offen", "", "offen"],
      ["g", miniBand("g", dunkel), "geschafft"],
      ["silber", miniBand("silber", dunkel, 12, 19), "Silber"],
      ["gold", miniBand("gold", dunkel, 12, 19), "Gold"],
    ] as [Stand, string, string][]).map(([wert, bild, text]) => lzKnopf(wert, bild, text, () => stand === wert, () => (stand = wert))),
    trenner,
    // Merken lässt sich zu jedem Stand dazunehmen
    lzKnopf("l", miniBand("l", dunkel), "Merken", () => nurGemerkt, () => (nurGemerkt = !nurGemerkt)),
  );
  beschrifteReiter();
  // Die Auswahl startet immer im Reiter AB2 (Fabian 02.11.), sonst im ersten Reiter mit Leveln
  // W1 (Fabian 25.11.): „Zu den Leveln“ aus der Erfolgsmeldung öffnet beim Bereich des Levels;
  // sonst der Ordner, aus dem zuletzt ein Level geöffnet wurde (Fabian 25.11.), beim ersten Mal AB2
  const ziel = gruppe ?? leseOrdner();
  const start = daten.gruppen.find((g) => g.name === ziel && g.levels.length) ?? daten.gruppen.find((g) => g.name === "AB2" && g.levels.length) ?? daten.gruppen.find((g) => g.levels.length);
  lzLeiste.append(offenKnopf);
  zeigeGruppeUndZuletzt(start?.name ?? "");
}

/** Ordner und Level der mitgelieferten Level (für die Urkunde) */
export async function ladeGruppen(): Promise<{ name: string; levels: LevelEintrag[] }[]> {
  return (await ladeIndex()).gruppen;
}
/** Alle Zusatzangaben (für die Urkunde: Bausteine der geschafften Level) */
export const ladeAlleInfos = (): Promise<Record<string, LevelInfo>> => ladeInfos();
