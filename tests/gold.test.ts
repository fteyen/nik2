// @vitest-environment jsdom
// Jede Gold-Grenze in public/levels/gold.json muss mit einer Beispiel-Lösung erreichbar sein.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Interpreter } from "../src/interpreter";
import { vonKurzschrift } from "../src/kurzschrift";
import { leseWeltDatei } from "../src/worldFile";
import { bausteineVon, type Baustein } from "../src/bausteine";

const gold = JSON.parse(readFileSync("public/levels/gold.json", "utf8")) as { grenzen: Record<string, number>; ohneSchleife?: string[]; mitEigenerAnweisung?: string[]; mitZaehlschleife?: Record<string, number>; mitWiederholschleife?: string[]; mitVerzweigung?: string[]; mitSchachtelung?: string[]; mitUndOder?: string[]; liegenLassen?: Record<string, string[]>; pruefung?: Record<string, { besuchen?: string[]; ende: string }>; vorratLeer?: string[]; wegpunkteBelegt?: string[]; jedesFeldEins?: string[] };

/** Beispiel-Lösungen in Kurzschrift (gleiche Zählweise wie in der App) */
const LOESUNG: Record<string, string> = {
  "AB2/niki1.xml": "wh 3 [gv na]",
  "AB2/niki2.xml": "gv na wh 2 [gv gv na]",
  "AB2/niki3.xml": "gv na dl gv na wh 3 [dl wh 2 [gv na]]",
  "AB2/niki4.xml": "gv na dl wh 2 [gv] wh 2 [na] dr wh 3 [gv] wh 3 [na]",
  "AB2/niki5.xml": "dl gv dl wh 3 [gv] dl gv",
  "AB2/niki6.xml": "gv dl wh 2 [gv] dl wh 4 [gv] dl wh 2 [gv]",
  "AB2/niki7.xml": "wh 2 [dl] wh 2 [gv] wh 2 [dr wh 2 [gv]]",
  "AB2/niki8.xml": "dl gv dr gv gv wh 2 [dl gv gv]",
  "AB2/niki9.xml": "dr wh 4 [gv] wh 2 [dl gv gv]",
  "AB2/niki10.xml": "wh 2 [dl wh 3 [gv]] dl gv dr gv dl gv",
  "AB2/niki11.xml": "gv na dl gv wh 2 [na] dr gv na gv dl gv na dl gv",
  "AB2/niki12.xml": "gv dl gv dr wh 2 [gv] na dr gv na wh 2 [dl] gv dl wh 2 [gv] dr wh 2 [gv] dr gv",
  "AB2/niki13.xml": "wh 4 [gv]",
  "AB2/niki14.xml": "wh 6 [gv] dl wh 4 [gv]",
  "AB2/niki15.xml": "wh 14 [gv] dl wh 14 [gv]",
  "AB2/niki16.xml": "wh 5 [gv] dr wh 2 [gv]",
  "AB2/niki17.xml": "wh 6 [gv] dr wh 5 [gv] dr wh 4 [gv] dr wh 3 [gv] dr wh 2 [gv] dr gv",
  "AB2/niki18.xml": "wh 6 [gv] wh 4 [na] dr wh 5 [gv] wh 3 [na] dr wh 4 [gv] wh 2 [na] dr wh 3 [gv] na dr wh 2 [gv] dr gv",
  // niki19–21: das Startfeld ist das Ziel, Niki fährt einmal herum
  "AB2/niki19.xml": "wh 4 [wh 5 [gv] dl]",
  "AB2/niki20.xml": "wh 4 [gv] wh 2 [dl wh 4 [gv] dr wh 3 [gv] dr wh 4 [gv] dl wh 5 [gv] dr wh 4 [gv] dr wh 5 [gv]] wh 2 [dr] wh 4 [gv]",
  // niki22, niki24: ohne Zielflagge, gold.json „pruefung“
  "AB2/niki22.xml": "whs (nicht rf?) [gv]",
  "AB2/niki24.xml": "gv whs (nicht rf?) [gv] gv whs (nicht rf?) [gv] wh 2 [dl] wh 10 [gv]",
  "AB2/niki21.xml": "wh 12 [gv] dr wh 4 [gv] dr wh 13 [gv] dr wh 4 [gv] dr gv",
  "AB2/niki23.xml": "whs (nicht rf?) [gv na]",
  "AB2/niki25.xml": "whs (nicht vf?) [dl gv dr gv] whs (nicht rf?) [gv] na", // Jg7 Kap. 5, Aufg. 2,
  "AB2/niki26.xml": "whs (nicht fb?) [falls (vf?) [gv] sonst [dl gv dr]] na",
  "AB2/niki27.xml": "whs (nicht fb?) [falls (rf?) [dr gv] sonst [falls (vf?) [gv] sonst [dl]]] na", // rechte Hand an der Mauer, klappt in allen drei Treppen
  "AB2/niki28.xml": "whs (vf?) [gv]", // bis zum Wegpunkt vor der Mauer
  "AB2/niki29.xml": "whs (vf?) [whs (fb?) [na] gv]",
  "AB2/niki30.xml": "whs (nicht ze?) [whs (fb?) [na] gv]", // die Zahnräder hinter dem Ziel bleiben liegen
  "AB2/niki31.xml": "whs (nicht lf? oder nicht rf?) [whs (fb?) [na] gv] na", // Jg6 Kap. 9: und/oder
  "AB2/niki32.xml": "whs (vf?) [whs (fb?) [na] gv]",
  "AB2/niki33.xml": "dl whs (vf? und nicht fb?) [gv] na", // Jg6 Kap. 9, Aufg. 3b; Niki schaut am Anfang zur Mauer
  // Gänge (Jg6 Kap. 8, Aufg. 4): ein Programm für alle vier
  "AB3/A_1_Gang.xml": "whs (vf?) [gv whs (fb?) [na]]",
  "AB3/A_2_Gang.xml": "whs (vf?) [gv whs (fb?) [na]]",
  "AB3/A_3_Gang.xml": "whs (vf?) [gv whs (fb?) [na]]",
  "AB3/A_4_Gang.xml": "whs (vf?) [gv whs (fb?) [na]]",
};
// Ein Programm für alle Vorrats-Räume: Reihe abräumen, am Ende eine Reihe weiter und zurück
// Jg6 Kap. 10, Aufg. 2: eigene Anweisung „reihe“
const RAUM = "anweisung reihe [whs (fb?) [na] whs (vf?) [gv whs (fb?) [na]] dl dl whs (vf?) [gv] dl] reihe whs (vf?) [gv dl reihe]";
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
// Spirale: Zahnrad ablegen, an der Mauer oder vor einem schon gelegten Zahnrad rechts abbiegen
LOESUNG["AB4/A_3_Spirale.xml"] = "anweisung vier [wh 4 [gv lg]] anweisung drei [wh 3 [gv lg]] anweisung zwei [wh 2 [gv lg]] anweisung eins [gv lg] lg vier dr drei dr vier dr zwei dr drei dr eins dr zwei"; // Jg6 Kap. 10, Aufg. 3
// Gänge: in jeden Gang bis zum Wegpunkt, ein Zahnrad ablegen, zurück
LOESUNG["AB3/A_7_Gaenge.xml"] = "anweisung gangErkunden [dr whs (vf?) [gv] lg dl dl whs (vf?) [gv] dr] falls (rf?) [gangErkunden] whs (vf?) [gv falls (rf?) [gangErkunden]]"; // Jg6 Kap. 10, ★ Aufg. 4
LOESUNG["AB4/A_2_Vorratsammeln.xml"] = "anweisung Z [whs (fb?) [na]] anweisung R [Z wh 2 [gv Z]] R dl gv dl R dr gv dr R";

// Labyrinth (nach dem Blockly-Labyrinth), Gold nur mit Schleife
LOESUNG["Labyrinth/1_Kurzer_Weg.xml"] = "wh 2 [gv]";
LOESUNG["Labyrinth/2_Ausweichen.xml"] = "gv dl wh 2 [gv dr]";
LOESUNG["Labyrinth/3_Geradeaus.xml"] = "whs (nicht ze?) [gv]";
LOESUNG["Labyrinth/4_Stufen.xml"] = "whs (nicht ze?) [gv dl gv dr]";
LOESUNG["Labyrinth/5_Links_abbiegen.xml"] = "whs (nicht ze?) [falls (lf?) [dl] gv]";
LOESUNG["Labyrinth/6_Spirale.xml"] = "whs (nicht ze?) [falls (lf?) [dl] gv]";
LOESUNG["Labyrinth/7_Rechts_abbiegen.xml"] = "whs (nicht ze?) [falls (rf?) [dr] gv]";
LOESUNG["Labyrinth/8_Links-Rechts.xml"] = "whs (nicht ze?) [gv falls (lf?) [dl] falls (rf?) [dr]]";
LOESUNG["Labyrinth/9_Kreuzungen.xml"] = "whs (nicht ze?) [falls (vf?) [gv] sonst [falls (lf?) [dl gv]]]";
LOESUNG["Labyrinth/10_Irrgarten.xml"] = "whs (nicht ze?) [falls (lf?) [dl] falls (vf?) [gv] sonst [dr]]";

// Knobeln: Varianten zu Labyrinth 5–9, Gold nur mit Schleife
LOESUNG["Knobeln/1_Nischen.xml"] = "whs (nicht ze?) [falls (lf?) [dl] gv]";
LOESUNG["Knobeln/2_Schneckenhaus.xml"] = "whs (nicht ze?) [falls (lf?) [dl] gv]";
LOESUNG["Knobeln/3_Strudel.xml"] = "whs (nicht ze?) [falls (rf?) [dr] gv]";
LOESUNG["Knobeln/4_Serpentinen.xml"] = "whs (nicht ze?) [falls (lf?) [dl] falls (rf?) [dr] gv]";
LOESUNG["Knobeln/5_Holzwege.xml"] = "whs (nicht ze?) [falls (vf?) [gv] sonst [falls (lf?) [dl gv]]]";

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
      // Spirale: der Raum (5 × 4 Felder oben links) ist mit je einem Zahnrad ausgelegt
      if (gold.jedesFeldEins?.includes(pfad)) expect(welt.felder.slice(0, 5).every((sp) => sp.slice(0, 4).every((f) => f.scheiben === 1))).toBe(true);
      if (gold.vorratLeer?.includes(pfad) || gold.jedesFeldEins?.includes(pfad)) expect(welt.niki.vorrat).toBe(0);
      else if (gold.wegpunkteBelegt?.includes(pfad)) expect(welt.felder.flat().filter((f) => f.wegpunkt && f.scheiben === 0)).toEqual([]);
      else {
        // liegenLassen: diese Felder behalten ihre Zahnräder, alle anderen sind leer
        const bleiben = gold.liegenLassen?.[pfad] ?? [];
        const { welt: anfang } = leseWeltDatei(readFileSync(`public/levels/${pfad}`, "utf8"));
        welt.felder.forEach((sp, x) => sp.forEach((f, y) => expect(f.scheiben, `Feld ${x},${y}`).toBe(bleiben.includes(`${x},${y}`) ? anfang.felder[x][y].scheiben : 0)));
      }
      if (gibtZiel) expect(welt.felder[welt.niki.x][welt.niki.y].ziel).toBe(true);
      const pr = gold.pruefung?.[pfad];
      if (pr) {
        for (const f of pr.besuchen ?? []) expect(besucht.has(f), `über ${f} gefahren`).toBe(true);
        expect(`${welt.niki.x},${welt.niki.y}`).toBe(pr.ende === "start" ? `${welt.start.x},${welt.start.y}` : pr.ende);
      }
      const { anzahl, schleife } = zaehle(xml);
      expect(anzahl).toBeLessThanOrEqual(grenze);
      if (!gold.ohneSchleife?.includes(pfad)) expect(schleife).toBe(true);
      if (gold.mitEigenerAnweisung?.includes(pfad)) expect(xml).toContain("procedures_callnoreturn");
      const zaehl = gold.mitZaehlschleife?.[pfad];
      if (gold.mitWiederholschleife?.includes(pfad)) expect(xml).toContain('type="schleife"');
      if (gold.mitVerzweigung?.includes(pfad)) expect(xml).toMatch(/type="if(else)?"/);
      if (gold.mitUndOder?.includes(pfad)) expect(xml).toContain('type="logic_operation"');
      if (gold.mitSchachtelung?.includes(pfad)) expect(xml).toMatch(/type="(schleife|controls_repeat_ext)"[\s\S]*type="(schleife|controls_repeat_ext)"/);
      if (zaehl) expect(xml.split('type="controls_repeat_ext"').length - 1).toBeGreaterThanOrEqual(zaehl);
    });
  }
});

// Wächter (Fabian 03.11.): Die Beispiel-Lösung benutzt genau die Bausteine, die der Filter in der Levelauswahl zeigt.
// Eine zusätzliche Zählschleife ist erlaubt (z. B. niki24: „wh 10 [gv]“ für den Rückweg).
const info = JSON.parse(readFileSync("public/levels/level-info.json", "utf8")).level as Record<string, { bausteine: Baustein[] }>;
function benutzt(xml: string): Set<Baustein> {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const b = new Set<Baustein>();
  for (const el of doc.getElementsByTagName("block")) {
    const t = el.getAttribute("type");
    if (t === "controls_repeat_ext") b.add("Zählschleife");
    if (t === "schleife") b.add("Wiederholschleife");
    if (t === "if" || t === "ifelse") b.add("Verzweigungen");
    if (t === "logic_operation") b.add("und/oder");
    if (t === "procedures_callnoreturn") b.add("Eigene Anweisungen");
    const schleife = (x: string | null) => x === "controls_repeat_ext" || x === "schleife";
    if (schleife(t) && [...el.getElementsByTagName("block")].some((d) => schleife(d.getAttribute("type")))) b.add("Schleife in Schleife");
  }
  return b;
}
describe("Filter-Bausteine passen zur Beispiel-Lösung", () => {
  for (const pfad of Object.keys(gold.grenzen)) {
    it(pfad, () => {
      const erwartet = bausteineVon(pfad, gold, info[pfad]?.bausteine ?? []);
      const hat = benutzt(vonKurzschrift(LOESUNG[pfad]));
      if (!erwartet.includes("Schleife in Schleife")) hat.delete("Schleife in Schleife");
      if (!erwartet.includes("Zählschleife")) hat.delete("Zählschleife");
      expect([...hat].sort()).toEqual([...erwartet].sort());
    });
  }
});
