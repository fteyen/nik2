// Auswahlbildschirm für die mitgelieferten Level (public/levels), mit Vorschaubild je Level.
import { weltBild } from "./view";
import { bestzeit } from "./konto";
import { langerDruck, zeigeBlase } from "./druck";
import { leseWeltDatei } from "./worldFile";

interface LevelEintrag {
  titel: string;
  pfad: string;
}

interface LevelIndex {
  gruppen: { name: string; levels: LevelEintrag[] }[];
}

const BASIS = `${import.meta.env.BASE_URL}levels/`;

let index: Promise<LevelIndex> | null = null;
let letzteGruppe = "";
const dateien = new Map<string, Promise<string>>();

function ladeIndex(): Promise<LevelIndex> {
  index ??= fetch(`${BASIS}index.json`).then((a) => (a.ok ? a.json() : Promise.reject(new Error(String(a.status)))));
  return index;
}

/** Zusatzangaben zu einem Level aus public/levels/level-info.json (die Level-Dateien bleiben unverändert). */
export interface LevelInfo {
  aufgabe: string;
  ziel: string;
  /** empfohlene Bausteine laut Anleitung; leer = nur Anweisungen */
  bausteine: Baustein[];
  idee?: string;
  quelle: "belegt" | "abgeleitet" | "unklar";
}
export type Baustein = "Abfragen" | "Verzweigungen" | "Zählschleife" | "Wiederholschleife" | "Eigene Anweisungen";

let infos: Promise<Record<string, LevelInfo>> | null = null;
function ladeInfos(): Promise<Record<string, LevelInfo>> {
  infos ??= fetch(`${BASIS}level-info.json`)
    .then((a) => (a.ok ? a.json() : { level: {} }))
    .then((d: { level: Record<string, LevelInfo> }) => d.level)
    .catch(() => ({}));
  return infos;
}
export async function ladeLevelInfo(pfad: string): Promise<LevelInfo | null> {
  return (await ladeInfos())[pfad] ?? null;
}

/** Filter-Schilder in den Farben der Blockly-Kategorien; "Anweisungen" steht für Level, die nur Anweisungen brauchen. */
type Filter = Baustein | "Anweisungen";
const FILTER: { wert: Filter; klasse: string }[] = [
  { wert: "Anweisungen", klasse: "anweisungen" },
  { wert: "Zählschleife", klasse: "schleifen" },
  { wert: "Abfragen", klasse: "abfragen" },
  { wert: "Wiederholschleife", klasse: "schleifen" },
  { wert: "Verzweigungen", klasse: "verzweigungen" },
  { wert: "Eigene Anweisungen", klasse: "eigene" },
];
const klasseVon = (wert: Filter) => FILTER.find((f) => f.wert === wert)!.klasse;
const aktiveFilter = new Set<Filter>();
function passt(info: LevelInfo | undefined): boolean {
  if (!aktiveFilter.size) return true;
  if (!info) return false;
  return [...aktiveFilter].every((f) => (f === "Anweisungen" ? info.bausteine.length === 0 : info.bausteine.includes(f)));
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
      fetch(BASIS + pfad.split("/").map(encodeURIComponent).join("/")).then((a) =>
        a.ok ? a.text() : Promise.reject(new Error(String(a.status))),
      ),
    );
  }
  return dateien.get(pfad)!;
}

/** Zeigt den Auswahlbildschirm; gewaehlt bekommt Text und Dateinamen des gewählten Levels. */
export async function zeigeLevelwahl(gewaehlt: (text: string, name: string, pfad: string) => void): Promise<void> {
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
    const passende = (daten.gruppen.find((g) => g.name === name)?.levels ?? []).filter((l) => passt(info[l.pfad]));
    if (!passende.length) {
      const leer = document.createElement("p");
      leer.className = "levelleer";
      leer.textContent = "In diesem Bereich gibt es kein Level mit diesen Bausteinen.";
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
      // Empfohlene Bausteine: beim Darüberfahren über der Vorschau, auf Touch-Geräten klein darunter.
      const bausteine = document.createElement("span");
      bausteine.className = "karte-bausteine";
      const empfohlen = info[level.pfad]?.bausteine;
      if (empfohlen) {
        const liste: Filter[] = empfohlen.length ? empfohlen : ["Anweisungen"];
        bausteine.append(...liste.map((b) => schild(b, klasseVon(b))));
        karte.title = `Empfohlene Bausteine: ${empfohlen.length ? empfohlen.join(", ") : "nur Anweisungen"}`;
      }
      bild.append(bausteine);
      karte.append(bild, unter);
      raster.append(karte);
      ladeLevelText(level.pfad)
        .then((text) => bild.append(weltBild(leseWeltDatei(text).welt)))
        .catch(() => (bild.textContent = "?"));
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

  // Reiter zeigen bei aktivem Filter die Anzahl passender Level.
  const beschrifteReiter = () => {
    for (const knopf of reiter.querySelectorAll<HTMLButtonElement>("button")) {
      const g = daten.gruppen.find((gr) => gr.name === knopf.dataset.gruppe)!;
      const n = g.levels.filter((l) => passt(info[l.pfad])).length;
      knopf.textContent = aktiveFilter.size ? `${g.name} (${n})` : g.name;
      knopf.classList.toggle("ohne-treffer", aktiveFilter.size > 0 && n === 0);
    }
  };
  reiter.replaceChildren(
    ...daten.gruppen.map((g) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.setAttribute("role", "tab");
      knopf.dataset.gruppe = g.name;
      knopf.textContent = g.name;
      knopf.addEventListener("click", () => zeigeGruppe(g.name));
      return knopf;
    }),
  );
  const label = document.createElement("span");
  label.className = "levelfilter-label";
  label.textContent = "Bausteine:";
  filterLeiste.replaceChildren(
    label,
    ...FILTER.map(({ wert, klasse }) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.className = `baustein-schild filter ${klasse}`;
      knopf.textContent = wert === "Anweisungen" ? "nur Anweisungen" : wert;
      knopf.dataset.wert = wert;
      knopf.setAttribute("aria-pressed", String(aktiveFilter.has(wert)));
      knopf.addEventListener("click", () => {
        if (aktiveFilter.has(wert)) aktiveFilter.delete(wert);
        else {
          // „nur Anweisungen“ schließt die anderen Bausteine aus und umgekehrt.
          if (wert === "Anweisungen") aktiveFilter.clear();
          else aktiveFilter.delete("Anweisungen");
          aktiveFilter.add(wert);
        }
        for (const k of filterLeiste.querySelectorAll<HTMLButtonElement>("button.filter"))
          k.setAttribute("aria-pressed", String(aktiveFilter.has(k.dataset.wert as Filter)));
        beschrifteReiter();
        zeigeGruppe(letzteGruppe);
      });
      return knopf;
    }),
  );
  beschrifteReiter();
  const vorhanden = daten.gruppen.some((g) => g.name === letzteGruppe);
  zeigeGruppe(vorhanden ? letzteGruppe : (daten.gruppen.find((g) => g.levels.length)?.name ?? ""));
}
