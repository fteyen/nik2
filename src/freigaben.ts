// Freigaben aus der Werkstatt: gelten für alle Benutzer, kommen beim Start vom Server (api/niki.php „freigaben“).
// Ohne Server (z. B. Entwicklung oder offline) gilt der Standard. Dieselben Namen stehen in api/lib.php (FREIGABEN).
import { rufe } from "./konto";

export interface Freigaben {
  zeitspiel: "an" | "aus";
  hochladen: "an" | "aus";
  anmeldung: "an" | "aus";
  tipps: "an" | "aus";
  kurzschrift: "an" | "aus";
  stufen: "an" | "aus";
  urkunde: "immer" | "lehrling" | "geselle" | "meister" | "aus";
}

export const STANDARD: Freigaben = {
  zeitspiel: "an",
  hochladen: "an",
  anmeldung: "an",
  tipps: "an",
  kurzschrift: "an",
  stufen: "an",
  urkunde: "lehrling",
};
const WERTE: { [K in keyof Freigaben]: Freigaben[K][] } = {
  zeitspiel: ["an", "aus"],
  hochladen: ["an", "aus"],
  anmeldung: ["an", "aus"],
  tipps: ["an", "aus"],
  kurzschrift: ["an", "aus"],
  stufen: ["an", "aus"],
  urkunde: ["immer", "lehrling", "geselle", "meister", "aus"],
};

let aktuell: Freigaben = { ...STANDARD };
export const freigabe = (): Freigaben => aktuell;
/** Ordner, die die Werkstatt gesperrt hat (Standard: keiner) */
let gesperrt: string[] = [];
export const ordnerGesperrt = (name: string): boolean => gesperrt.includes(name);

/** Übernimmt nur bekannte Namen mit erlaubten Werten. */
export function setzeFreigaben(roh: unknown): void {
  const neu: Freigaben = { ...STANDARD };
  if (roh && typeof roh === "object") {
    for (const name of Object.keys(STANDARD) as (keyof Freigaben)[]) {
      const wert = (roh as Record<string, unknown>)[name];
      if ((WERTE[name] as unknown[]).includes(wert)) (neu as unknown as Record<string, unknown>)[name] = wert;
    }
  }
  aktuell = neu;
  const liste = roh && typeof roh === "object" ? (roh as Record<string, unknown>).gesperrt : null;
  gesperrt = Array.isArray(liste) ? liste.filter((n): n is string => typeof n === "string" && n !== "Beispiele") : [];
  document.dispatchEvent(new Event("niki-freigaben"));
}

export async function ladeFreigaben(): Promise<void> {
  try {
    const a = await rufe("freigaben");
    if (a.ok) setzeFreigaben(a.freigaben);
  } catch {
    /* ohne Server: Standard */
  }
}
