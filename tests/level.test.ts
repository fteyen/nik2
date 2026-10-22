import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Interpreter } from "../src/interpreter";
import { leseWeltDatei } from "../src/worldFile";

describe("Beispiel-Level", () => {
  it("Spielwiese-Loesung sammelt alles ein und erreicht das Ziel", () => {
    const { programmXml, welt } = leseWeltDatei(readFileSync("public/levels/Spielwiese-Loesung.xml", "utf8"));
    for (const _ of new Interpreter(programmXml, welt).lauf());
    expect(welt.felder.flat().every((f) => f.scheiben === 0)).toBe(true);
    expect(welt.felder[welt.niki.x][welt.niki.y].ziel).toBe(true);
  });
});

describe("Levelliste", () => {
  it("alle Level aus index.json lassen sich lesen", () => {
    const index = JSON.parse(readFileSync("public/levels/index.json", "utf8"));
    const pfade: string[] = index.gruppen.flatMap((g: { levels: { pfad: string }[] }) => g.levels.map((l) => l.pfad));
    expect(pfade.length).toBe(64); // 5 Beispiele (davon 2 für das Spiel gegen die Zeit), 45 AB-Level, 4 in AB5 und 10 im Labyrinth
    for (const pfad of pfade) expect(() => leseWeltDatei(readFileSync(`public/levels/${pfad}`, "utf8"))).not.toThrow();
  });
});

describe("Richtungen wie im Original", () => {
  it("in AB2/niki10 schaut Niki nach Süden (zur Mauer), links von ihm ist Osten", () => {
    const { welt } = leseWeltDatei(readFileSync("public/levels/AB2/niki10.xml", "utf8"));
    welt.niki = { ...welt.start };
    const { x, y } = welt.niki;
    const xml = '<xml><block type="programm"><next><block type="drehelinks"><next><block type="vorwaerts"></block></next></block></next></block></xml>';
    for (const _ of new Interpreter(xml, welt).lauf());
    expect(welt.start.richtung).toBe(1);
    expect(welt.felder[x][y + 1].mauer).toBe(true);
    expect(welt.niki).toMatchObject({ x: x + 1, y, richtung: 0 });
  });
});

describe("Spielwiese mit Wiederholschleifen", () => {
  it("startet ohne Blöcke und wird mit einer kurzen solange-Schleife gelöst, auf dem Ziel liegt keine Münze", async () => {
    const { vonKurzschrift } = await import("../src/kurzschrift");
    const text = readFileSync("public/levels/Spielwiese-Schleife.xml", "utf8");
    const { programmXml, welt } = leseWeltDatei(text);
    expect(programmXml).not.toContain('type="schleife"');
    for (const _ of new Interpreter(vonKurzschrift("whs (nicht ze?) [na gv]"), welt).lauf());
    expect(welt.felder.flat().every((f) => f.scheiben === 0)).toBe(true);
    expect(welt.felder[welt.niki.x][welt.niki.y].ziel).toBe(true);
  });
});

describe("Keine Münzen auf dem Ziel", () => {
  it("in keinem Level", () => {
    const index = JSON.parse(readFileSync("public/levels/index.json", "utf8"));
    for (const g of index.gruppen) for (const l of g.levels) {
      const { welt } = leseWeltDatei(readFileSync(`public/levels/${l.pfad}`, "utf8"));
      expect(welt.felder.flat().some((f) => f.ziel && f.scheiben > 0), l.pfad).toBe(false);
    }
  });
});


describe("Level-Infos", () => {
  it("gibt es für jedes mitgelieferte Level, mit gültigen Bausteinen", async () => {
    const fs = await import("node:fs");
    const index = JSON.parse(fs.readFileSync("public/levels/index.json", "utf8")) as { gruppen: { levels: { pfad: string }[] }[] };
    const { level } = JSON.parse(fs.readFileSync("public/levels/level-info.json", "utf8")) as { level: Record<string, { ziel: string; bausteine: string[]; quelle: string }> };
    const erlaubt = ["Abfragen", "Verzweigungen", "Zählschleife", "Wiederholschleife", "Eigene Anweisungen"];
    for (const { pfad } of index.gruppen.flatMap((g) => g.levels)) {
      expect(level[pfad], pfad).toBeDefined();
      expect(level[pfad].ziel.length).toBeGreaterThan(5);
      expect(level[pfad].bausteine.every((b) => erlaubt.includes(b)), pfad).toBe(true);
      expect(["belegt", "abgeleitet", "unklar"]).toContain(level[pfad].quelle);
    }
  });
});

describe("Wegpunkte (Feld „pilz“)", () => {
  it("Kletterpark hat 3 Wegpunkte, und Speichern behält sie", async () => {
    const { schreibeWeltDatei } = await import("../src/worldFile");
    const datei = leseWeltDatei(readFileSync("public/levels/AB5/Kletterpark.xml", "utf8"));
    const punkte = (w: typeof datei.welt) => w.felder.flatMap((sp, x) => sp.map((f, y) => (f.wegpunkt ? `${x},${y}` : ""))).filter(Boolean);
    expect(punkte(datei.welt)).toEqual(["5,10", "8,10", "11,10"]);
    expect(punkte(leseWeltDatei(schreibeWeltDatei(datei)).welt)).toEqual(["5,10", "8,10", "11,10"]);
  });
});
