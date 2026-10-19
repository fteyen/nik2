// Auswahlbildschirm für die mitgelieferten Level (public/levels), mit Vorschaubild je Level.
import { GROESSE, type Welt } from "./world";
import { leseWeltDatei } from "./worldFile";

interface LevelEintrag {
  titel: string;
  pfad: string;
}

interface LevelIndex {
  gruppen: { name: string; levels: LevelEintrag[] }[];
}

const BASIS = `${import.meta.env.BASE_URL}levels/`;
const NS = "http://www.w3.org/2000/svg";

/** Kleines Vorschaubild: Mauern, Münzen, Ziel und Niki in Blickrichtung. */
export function vorschauSvg(w: Welt): SVGSVGElement {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", `-0.3 -0.3 ${GROESSE + 0.6} ${GROESSE + 0.6}`);
  svg.setAttribute("aria-hidden", "true");
  let s = `<rect x="-0.15" y="-0.15" width="${GROESSE + 0.3}" height="${GROESSE + 0.3}" rx="0.4" fill="#fff" stroke="#8b1a1a" stroke-width="0.3"/>`;
  for (let i = 1; i < GROESSE; i++) {
    s += `<path d="M${i} 0V${GROESSE}M0 ${i}H${GROESSE}" stroke="#d3d7dd" stroke-width="0.05"/>`;
  }
  for (let x = 0; x < GROESSE; x++) {
    for (let y = 0; y < GROESSE; y++) {
      const f = w.felder[x][y];
      if (f.mauer) s += `<rect x="${x + 0.04}" y="${y + 0.04}" width="0.92" height="0.92" rx="0.12" fill="#c0392b"/>`;
      if (f.ziel) s += `<rect x="${x + 0.1}" y="${y + 0.1}" width="0.8" height="0.8" rx="0.1" fill="#fde3e1" stroke="#d62828" stroke-width="0.12"/><circle cx="${x + 0.5}" cy="${y + 0.4}" r="0.2" fill="#d62828"/>`;
      if (f.scheiben > 0) s += `<circle cx="${x + 0.5}" cy="${y + 0.5}" r="0.32" fill="#2a6fdb"/>`;
    }
  }
  const { x, y, richtung } = w.start;
  s += `<g transform="translate(${x + 0.5} ${y + 0.5}) rotate(${90 * richtung})">
    <rect x="-0.4" y="-0.38" width="0.76" height="0.76" rx="0.18" fill="#1f5fd6"/>
    <path d="M0.36 -0.2 L0.55 0 L0.36 0.2 Z" fill="#ffcc00"/></g>`;
  svg.innerHTML = s;
  return svg;
}

let index: Promise<LevelIndex> | null = null;
let letzteGruppe = "";
const dateien = new Map<string, Promise<string>>();

function ladeIndex(): Promise<LevelIndex> {
  index ??= fetch(`${BASIS}index.json`).then((a) => (a.ok ? a.json() : Promise.reject(new Error(String(a.status)))));
  return index;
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
export async function zeigeLevelwahl(gewaehlt: (text: string, name: string) => void): Promise<void> {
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
        .then((text) => bild.append(vorschauSvg(leseWeltDatei(text).welt)))
        .catch(() => (bild.textContent = "?"));
      karte.addEventListener("click", async () => {
        const name = level.pfad.split("/").pop()!;
        gewaehlt(await ladeLevelText(level.pfad), name);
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
