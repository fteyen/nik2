// Weltmodell: 15 × 15 Felder, Niki mit Position, Blickrichtung und Vorrat.

export const GROESSE = 15;

/** Blickrichtung im Uhrzeigersinn wie im Original: 0 Osten, 1 Süden, 2 Westen, 3 Norden
 *  (alle vier Richtungen am Original geprüft, z. B. AB2/niki10.xml: richtung 1 = Süden). */
export type Richtung = 0 | 1 | 2 | 3;

export interface Feld {
  mauer: boolean;
  ziel: boolean;
  scheiben: number;
  /** Vom Lehrer/Schüler markiertes Feld (grün); ohne Bedeutung für das Programm. */
  markiert: boolean;
  /** Wegpunkt (Datei: "pilz"): Niki muss darüberfahren; ohne Einfluss auf das Laufen. */
  wegpunkt: boolean;
}

export interface NikiZustand {
  x: number;
  y: number;
  richtung: Richtung;
  vorrat: number;
}

export interface Welt {
  /** felder[x][y], y = 0 ist die obere Zeile (wie im Original). */
  felder: Feld[][];
  niki: NikiZustand;
  start: NikiZustand;
}

export const MAX_VORRAT = 99;

export const SCHRITT: Record<Richtung, [number, number]> = {
  0: [1, 0],
  1: [0, 1],
  2: [-1, 0],
  3: [0, -1],
};

export function leereWelt(): Welt {
  const felder: Feld[][] = [];
  for (let x = 0; x < GROESSE; x++) {
    felder.push([]);
    for (let y = 0; y < GROESSE; y++) felder[x].push({ mauer: false, ziel: false, scheiben: 0, markiert: false, wegpunkt: false });
  }
  const niki: NikiZustand = { x: 0, y: 0, richtung: 0, vorrat: 0 };
  return { felder, niki, start: { ...niki } };
}

export function kopiereWelt(w: Welt): Welt {
  return {
    felder: w.felder.map((spalte) => spalte.map((f) => ({ ...f }))),
    niki: { ...w.niki },
    start: { ...w.start },
  };
}

export function linksVon(r: Richtung): Richtung {
  return ((r + 3) % 4) as Richtung;
}

export function rechtsVon(r: Richtung): Richtung {
  return ((r + 1) % 4) as Richtung;
}

/** Feld in Richtung r neben (x, y), oder null außerhalb der Welt. */
export function nachbar(x: number, y: number, r: Richtung): [number, number] | null {
  const [dx, dy] = SCHRITT[r];
  const nx = x + dx;
  const ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= GROESSE || ny >= GROESSE) return null;
  return [nx, ny];
}

export function istFrei(w: Welt, r: Richtung): boolean {
  const n = nachbar(w.niki.x, w.niki.y, r);
  return n !== null && !w.felder[n[0]][n[1]].mauer;
}

export function zumAnfang(w: Welt): void {
  w.niki = { ...w.start };
}
