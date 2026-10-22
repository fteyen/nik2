// Lesen und Schreiben des Original-Dateiformats: Blockly-XML direkt gefolgt von JSON mit der Welt.
import { GROESSE, leereWelt, MAX_VORRAT, type Richtung, type Welt } from "./world";

export interface WeltDatei {
  programmXml: string;
  welt: Welt;
}

interface FeldJson {
  xp: number;
  yp: number;
  niki: number;
  pilz?: number;
  mauer: number;
  ziel: number;
  scheiben: number;
  /** Zusatz älterer Fassungen der Neuentwicklung; wird nur noch gelesen, nicht mehr geschrieben. */
  markiert?: number;
}

function zahl(v: unknown, standard = 0): number {
  const n = typeof v === "string" ? parseInt(v, 10) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : standard;
}

function richtung(v: unknown): Richtung {
  return (((zahl(v) % 4) + 4) % 4) as Richtung;
}

/** Was für eine Datei ist das? welt: Programm plus Welt; anweisungen: nur eigene Anweisungen;
 *  programm: Blöcke ohne Welt; unbekannt: keine Niki-Datei (grund sagt, warum). */
export type DateiArt = { art: "welt" | "anweisungen" | "programm" | "unbekannt"; grund?: string; anzahlAnweisungen: number };
export function erkenneDatei(text: string): DateiArt {
  const unbekannt = (grund: string): DateiArt => ({ art: "unbekannt", grund, anzahlAnweisungen: 0 });
  if (text.length > 2_000_000) return unbekannt("Die Datei ist zu groß für eine Niki-Datei.");
  const ende = text.lastIndexOf("</xml>");
  const anfang = text.search(/<xml[\s>]/);
  if (ende < 0 || anfang < 0 || anfang > ende) return unbekannt("Sie enthält kein Niki-Programm.");
  const xml = text.slice(anfang, ende + "</xml>".length);
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  if (doc.getElementsByTagName("parsererror").length) return unbekannt("Ihr Programmteil ist beschädigt.");
  const oben = [...doc.documentElement.children].filter((k) => k.tagName === "block");
  const anzahlAnweisungen = oben.filter((b) => b.getAttribute("type") === "procedures_defnoreturn").length;
  const rest = text.slice(ende + "</xml>".length).trim();
  if (rest) {
    let json: { felder?: unknown };
    try {
      json = JSON.parse(rest);
    } catch {
      return unbekannt("Ihr Weltteil ist beschädigt.");
    }
    if (!Array.isArray(json.felder)) return unbekannt("Ihr Weltteil enthält keine Felder.");
    return { art: "welt", anzahlAnweisungen };
  }
  if (anzahlAnweisungen > 0 && anzahlAnweisungen === oben.length) return { art: "anweisungen", anzahlAnweisungen };
  if (oben.some((b) => b.getAttribute("type") === "programm")) return { art: "programm", anzahlAnweisungen };
  return unbekannt("Sie enthält weder eine Welt noch eigene Anweisungen.");
}

export function leseWeltDatei(text: string): WeltDatei {
  const ende = text.lastIndexOf("</xml>");
  if (ende < 0) throw new Error("Keine Niki-Datei: Programmteil (</xml>) fehlt.");
  const programmXml = text.slice(0, ende + "</xml>".length).trim();
  let json;
  try {
    json = JSON.parse(text.slice(ende + "</xml>".length).trim());
  } catch {
    throw new Error("Der Weltteil der Datei fehlt oder ist beschädigt.");
  }

  const welt = leereWelt();
  const felder: FeldJson[][] = Array.isArray(json.felder) ? json.felder : [];
  for (const spalte of felder) {
    for (const f of spalte ?? []) {
      const x = zahl(f.xp, -1);
      const y = zahl(f.yp, -1);
      if (x < 0 || y < 0 || x >= GROESSE || y >= GROESSE) continue;
      welt.felder[x][y] = { mauer: zahl(f.mauer) === 1, ziel: zahl(f.ziel) === 1, scheiben: zahl(f.scheiben), markiert: zahl(f.markiert) === 1, wegpunkt: zahl(f.pilz) === 1 };
    }
  }
  const vorrat = Math.min(MAX_VORRAT, zahl(json.anzahl)); // mehr als 99: einfach 99
  welt.niki = { x: zahl(json.nikiX), y: zahl(json.nikiY), richtung: richtung(json.richtung), vorrat };
  welt.start = {
    x: zahl(json.anfNikiX, welt.niki.x),
    y: zahl(json.anfNikiY, welt.niki.y),
    richtung: richtung(json.anfRichtung ?? json.richtung),
    vorrat,
  };
  return { programmXml, welt };
}

/** Schreibt im Format des Originals, damit Dateien dort weiter geöffnet werden können. */
export function schreibeWeltDatei({ programmXml, welt }: WeltDatei): string {
  const { niki, start } = welt;
  const felder: FeldJson[][] = welt.felder.map((spalte, x) =>
    spalte.map((f, y) => ({
      xp: x,
      yp: y,
      niki: x === niki.x && y === niki.y ? 1 : 0,
      pilz: f.wegpunkt ? 1 : 0, // Wegpunkt; das Original kennt das Feld und ignoriert es
      mauer: f.mauer ? 1 : 0,
      ziel: f.ziel ? 1 : 0,
      scheiben: f.scheiben,
      // markierte Felder werden nicht gespeichert (so nah wie möglich am Original); ältere Dateien damit lassen sich lesen
    })),
  );
  const json = {
    nikiX: niki.x,
    nikiY: niki.y,
    zielX: -1,
    zielY: -1,
    anfNikiX: start.x,
    anfNikiY: start.y,
    felder,
    richtung: niki.richtung,
    anfRichtung: start.richtung,
    anzahl: String(start.vorrat),
    bildsrc: "niki0.png",
  };
  return programmXml + JSON.stringify(json);
}
