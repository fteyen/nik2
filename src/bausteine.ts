// Empfohlene Bausteine je Level (Filter und Kürzel in der Levelauswahl). Wo gold.json Bedingungen nach dem
// Arbeitsheft setzt, werden sie daraus abgeleitet, damit Filter und Gold nie auseinanderlaufen (Fabian 03.11.).
// Ohne solche Bedingung (AB5, Labyrinth, Knobeln, …) gilt die Liste aus level-info.json.

export type Baustein = "Abfragen" | "Verzweigungen" | "Zählschleife" | "Wiederholschleife" | "Schleife in Schleife" | "und/oder" | "Eigene Anweisungen";

/** Die Teile von gold.json, aus denen sich die Bausteine ergeben */
export interface GoldRegeln {
  mitZaehlschleife?: Record<string, number>;
  mitWiederholschleife?: string[];
  mitSchachtelung?: string[];
  mitVerzweigung?: string[];
  mitUndOder?: string[];
  mitEigenerAnweisung?: string[];
}

/** Reihenfolge wie im Arbeitsheft: Kap. 3, 5, 8, 6, 9, 10 */
export const REIHENFOLGE: Baustein[] = ["Zählschleife", "Wiederholschleife", "Schleife in Schleife", "Verzweigungen", "und/oder", "Eigene Anweisungen"];

export function bausteineVon(pfad: string, gold: GoldRegeln, gespeichert: Baustein[]): Baustein[] {
  const b = new Set<Baustein>();
  if (gold.mitZaehlschleife?.[pfad]) b.add("Zählschleife");
  if (gold.mitWiederholschleife?.includes(pfad)) b.add("Wiederholschleife");
  if (gold.mitSchachtelung?.includes(pfad)) b.add("Schleife in Schleife");
  if (gold.mitVerzweigung?.includes(pfad)) b.add("Verzweigungen");
  if (gold.mitUndOder?.includes(pfad)) b.add("und/oder");
  if (gold.mitEigenerAnweisung?.includes(pfad)) b.add("Eigene Anweisungen");
  // AB5 hat kein Arbeitsheft: dort nur die eigene Anweisung als Gold-Bedingung, die Liste bleibt
  if (!b.size || pfad.startsWith("AB5/")) return gespeichert.filter((x) => x !== "Abfragen");
  return REIHENFOLGE.filter((x) => b.has(x));
}
