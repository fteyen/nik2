// Auswahlbildschirm für die mitgelieferten Level (public/levels), mit Vorschaubild je Level.
import { weltBild } from "./view";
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
export async function ladeLevelInfo(pfad: string): Promise<LevelInfo | null> {
  infos ??= fetch(`${BASIS}level-info.json`)
    .then((a) => (a.ok ? a.json() : { level: {} }))
    .then((d: { level: Record<string, LevelInfo> }) => d.level)
    .catch(() => ({}));
  return (await infos)[pfad] ?? null;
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
  dialog.showModal();

  let daten: LevelIndex;
  try {
    daten = await ladeIndex();
  } catch {
    raster.textContent = "Die Levelliste konnte nicht geladen werden.";
    return;
  }

  const zeigeGruppe = (name: string) => {
    letzteGruppe = name;
    for (const knopf of reiter.querySelectorAll("button")) knopf.setAttribute("aria-selected", String(knopf.textContent === name));
    raster.replaceChildren();
    for (const level of daten.gruppen.find((g) => g.name === name)?.levels ?? []) {
      const karte = document.createElement("button");
      karte.className = "levelkarte";
      karte.type = "button";
      const bild = document.createElement("div");
      bild.className = "levelbild";
      const unter = document.createElement("span");
      unter.textContent = level.titel;
      karte.append(bild, unter);
      raster.append(karte);
      ladeLevelText(level.pfad)
        .then((text) => bild.append(weltBild(leseWeltDatei(text).welt)))
        .catch(() => (bild.textContent = "?"));
      karte.addEventListener("click", async () => {
        const name = level.pfad.split("/").pop()!;
        gewaehlt(await ladeLevelText(level.pfad), name, level.pfad);
        dialog.close();
      });
    }
  };

  reiter.replaceChildren(
    ...daten.gruppen.map((g) => {
      const knopf = document.createElement("button");
      knopf.type = "button";
      knopf.setAttribute("role", "tab");
      knopf.textContent = g.name;
      knopf.addEventListener("click", () => zeigeGruppe(g.name));
      return knopf;
    }),
  );
  const vorhanden = daten.gruppen.some((g) => g.name === letzteGruppe);
  zeigeGruppe(vorhanden ? letzteGruppe : (daten.gruppen.find((g) => g.levels.length)?.name ?? ""));
}
