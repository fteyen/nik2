// @vitest-environment jsdom
// Jede Gold-Grenze in public/levels/gold.json muss mit einer Beispiel-Lösung erreichbar sein.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Interpreter } from "../src/interpreter";
import { vonKurzschrift } from "../src/kurzschrift";
import { leseWeltDatei } from "../src/worldFile";

const gold = JSON.parse(readFileSync("public/levels/gold.json", "utf8")) as { grenzen: Record<string, number>; ohneSchleife?: string[]; mitEigenerAnweisung?: string[] };

/** Beispiel-Lösungen in Kurzschrift (gleiche Zählweise wie in der App) */
const LOESUNG: Record<string, string> = {
  "Spielwiese.xml": "wh 2 [gv] na gv dl wh 2 [gv] dr wh 2 [gv] dr wh 2 [gv] dl gv na wh 2 [gv]",
  "Spielwiese-Loesung.xml": "wh 2 [gv] na gv dl wh 2 [gv] dr wh 2 [gv] dr wh 2 [gv] dl gv na wh 2 [gv]",
  "Spielwiese-Schleife.xml": "whs (nicht ze?) [na gv]",
  "Zickzack.xml": "wh 2 [gv] na wh 3 [gv] dl wh 3 [gv] na wh 3 [gv] dr wh 3 [gv] na wh 2 [gv] na wh 2 [gv]",
  "Haken.xml": "wh 3 [gv] na wh 3 [gv] na wh 2 [gv] dl wh 3 [gv] na wh 4 [gv] na wh 3 [gv] dl wh 3 [gv] na wh 3 [gv]",
  "AB2/niki1.xml": "gv na gv na gv na",
  "AB2/niki2.xml": "gv na gv gv na gv gv na",
  "AB2/niki3.xml": "gv na dl gv na dl gv na gv na dl gv na gv na dl gv na gv na",
  "AB2/niki4.xml": "gv na dl gv gv na na dr gv gv gv na na na",
  "AB2/niki5.xml": "dl gv dl gv gv gv dl gv",
  "AB2/niki6.xml": "gv dl gv gv dl gv gv gv gv dl gv gv",
  "AB2/niki7.xml": "dl dl gv gv dr gv gv dr gv gv",
  "AB2/niki8.xml": "dl gv dr gv gv dl gv gv dl gv gv",
  "AB2/niki9.xml": "dr gv gv gv gv dl gv gv dl gv gv",
  "AB2/niki10.xml": "dl gv gv gv dl gv gv gv dl gv dr gv dl gv",
  "AB2/niki11.xml": "gv na dl gv na na dr gv na gv dl gv na dl gv",
  "AB2/niki12.xml": "gv dl gv dr gv gv na dr gv na dl dl gv dl gv gv dr gv gv dr gv",
  "AB2/niki13.xml": "wh 4 [gv]",
  "AB2/niki14.xml": "wh 6 [gv] dl wh 4 [gv]",
  "AB2/niki15.xml": "wh 14 [gv] dl wh 14 [gv]",
  "AB2/niki16.xml": "wh 5 [gv] dr wh 2 [gv]",
  "AB2/niki17.xml": "whs (nicht ze?) [whs (vf?) [gv] dr]",
  "AB2/niki18.xml": "wh 6 [gv] wh 4 [na] dr wh 5 [gv] wh 3 [na] dr wh 4 [gv] wh 2 [na] dr wh 3 [gv] na dr wh 2 [gv] dr gv",
  "AB2/niki23.xml": "whs (nicht rf?) [gv na]",
  "AB2/niki25.xml": "wh 5 [dl gv dr gv] wh 5 [gv] na",
  "AB2/niki26.xml": "whs (nicht fb?) [falls (vf?) [gv] sonst [dl gv dr]] na",
  "AB2/niki27.xml": "wh 2 [gv] wh 3 [dl wh 3 [gv] dr wh 3 [gv]] wh 2 [gv] na", // Überhang: die Treppe aus 26 läuft hier gegen eine Mauer
  "AB2/niki29.xml": "whs (vf?) [whs (fb?) [na] gv]",
  "AB2/niki30.xml": "whs (vf?) [whs (fb?) [na] gv] wh 2 [dl] whs (nicht ze?) [gv]",
  "AB2/niki31.xml": "whs (vf?) [falls (fb?) [na] gv]",
  "AB2/niki32.xml": "whs (vf?) [falls (fb?) [na] gv]",
  "AB2/niki33.xml": "dl whs (nicht rf?) [falls (fb?) [na] gv]", // Niki schaut am Anfang zur Mauer
  "AB3/A_1_Gang.xml": "whs (vf?) [falls (fb?) [na] gv]",
  "AB3/A_2_Gang.xml": "whs (vf?) [whs (fb?) [na] gv]",
  "AB3/A_3_Gang.xml": "whs (vf?) [falls (fb?) [na] gv]",
  "AB3/A_4_Gang.xml": "whs (vf?) [whs (fb?) [na] gv]",
};
// Ein Programm für alle Vorrats-Räume: Reihe abräumen, am Ende eine Reihe weiter und zurück
const RAUM = "anweisung R [na wh 4 [gv na]] R whs (rf?) [dr gv dr R falls (lf?) [dl gv dl R] sonst [dl]]";
LOESUNG["AB3/A_5_Vorrat_kl.xml"] = RAUM;
LOESUNG["AB3/A_6_Vorrat_gr.xml"] = RAUM;
LOESUNG["AB3/A_6_Vorrat_var.xml"] = RAUM;
// Labyrinth: an der rechten Wand entlang, unterwegs alles einsammeln
const LABYRINTH = "whs (nicht ze?) [whs (fb?) [na] falls (rf?) [dr gv] sonst [falls (vf?) [gv] sonst [dl]]]";
LOESUNG["AB3/A_8_Labyrinth.xml"] = LABYRINTH;
LOESUNG["AB4/A_1_Labyrinth.xml"] = LABYRINTH;
LOESUNG["AB5/Staffellauf.xml"] = "anweisung schritt [falls (vf?) [gv] sonst [dl gv dr gv gv dr gv dl]] whs (nicht fb?) [schritt] na dl dl whs (nicht ze?) [schritt]";
LOESUNG["AB5/Schnitzeljagd.xml"] = "anweisung abbiegen [falls (fb?) [na dl] sonst [dr]] whs (nicht ze?) [whs (vf?) [gv] abbiegen]";
LOESUNG["AB5/Kletterpark.xml"] = "anweisung klettere [dl whs (nicht rf?) [gv] dr gv gv dr whs (vf?) [gv] dl] whs (nicht ze?) [falls (vf?) [gv] sonst [klettere]]";
LOESUNG["AB5/Staffellauf-Fundstuecke.xml"] = "anweisung schritt [falls (fb?) [na] falls (vf?) [gv] sonst [dl gv dr gv gv dr gv dl]] whs (lf?) [schritt] dl dl whs (nicht ze?) [schritt]";
LOESUNG["AB4/A_2_Vorratsammeln.xml"] = "anweisung Z [whs (fb?) [na]] anweisung R [Z wh 2 [gv Z]] R dl gv dl R dr gv dr R";

/** Blöcke wie in der App: alles außer „Programm“ und Schatten (die Zahl in „wiederhole“). */
function zaehle(xml: string): { anzahl: number; schleife: boolean } {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const bloecke = [...doc.getElementsByTagName("block")].filter((b) => b.getAttribute("type") !== "programm");
  return { anzahl: bloecke.length, schleife: bloecke.some((b) => ["controls_repeat_ext", "schleife"].includes(b.getAttribute("type") ?? "")) };
}

describe("Gold-Grenzen", () => {
  for (const [pfad, grenze] of Object.entries(gold.grenzen)) {
    it(`${pfad}: Gold mit höchstens ${grenze} Blöcken ist erreichbar`, () => {
      const loesung = LOESUNG[pfad];
      expect(loesung, "Beispiel-Lösung fehlt").toBeTruthy();
      const xml = vonKurzschrift(loesung);
      const { welt } = leseWeltDatei(readFileSync(`public/levels/${pfad}`, "utf8"));
      welt.niki = { ...welt.start };
      const gibtZiel = welt.felder.flat().some((f) => f.ziel);
      let schritte = 0;
      // Wegpunkte: Niki muss über jeden fahren
      const besucht = new Set([`${welt.niki.x},${welt.niki.y}`]);
      for (const _ of new Interpreter(xml, welt).lauf()) {
        if (++schritte > 20000) throw new Error("Endlosschleife");
        besucht.add(`${welt.niki.x},${welt.niki.y}`);
      }
      const wegpunkte = welt.felder.flatMap((sp, x) => sp.map((f, y) => (f.wegpunkt ? `${x},${y}` : ""))).filter(Boolean);
      expect(wegpunkte.filter((w) => !besucht.has(w))).toEqual([]);
      expect(welt.felder.flat().every((f) => f.scheiben === 0)).toBe(true);
      if (gibtZiel) expect(welt.felder[welt.niki.x][welt.niki.y].ziel).toBe(true);
      const { anzahl, schleife } = zaehle(xml);
      expect(anzahl).toBeLessThanOrEqual(grenze);
      if (!gold.ohneSchleife?.includes(pfad)) expect(schleife).toBe(true);
      if (gold.mitEigenerAnweisung?.includes(pfad)) expect(xml).toContain("procedures_callnoreturn");
    });
  }
});
