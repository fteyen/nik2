// Lesen und Schreiben des Original-Dateiformats: Blockly-XML direkt gefolgt von JSON mit der Welt.
import { GROESSE, leereWelt, type Richtung, type Welt } from "./world";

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
  /** Zusatz der Neuentwicklung; fehlt im Original und wird nur geschrieben, wenn ein Feld markiert ist. */
  markiert?: number;
}

function zahl(v: unknown, standard = 0): number {
  const n = typeof v === "string" ? parseInt(v, 10) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) ? n : standard;
}

function richtung(v: unknown): Richtung {
  return (((zahl(v) % 4) + 4) % 4) as Richtung;
}

export function leseWeltDatei(text: string): WeltDatei {
  const ende = text.lastIndexOf("</xml>");
  if (ende < 0) throw new Error("Keine Niki-Datei: Programmteil (</xml>) fehlt.");
  const programmXml = text.slice(0, ende + "</xml>".length).trim();
  const json = JSON.parse(text.slice(ende + "</xml>".length).trim());

  const welt = leereWelt();
  const felder: FeldJson[][] = Array.isArray(json.felder) ? json.felder : [];
  for (const spalte of felder) {
    for (const f of spalte ?? []) {
      const x = zahl(f.xp, -1);
      const y = zahl(f.yp, -1);
      if (x < 0 || y < 0 || x >= GROESSE || y >= GROESSE) continue;
      welt.felder[x][y] = { mauer: zahl(f.mauer) === 1, ziel: zahl(f.ziel) === 1, scheiben: zahl(f.scheiben), markiert: zahl(f.markiert) === 1 };
    }
  }
  const vorrat = zahl(json.anzahl);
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
      mauer: f.mauer ? 1 : 0,
      ziel: f.ziel ? 1 : 0,
      scheiben: f.scheiben,
      ...(f.markiert ? { markiert: 1 } : {}),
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
