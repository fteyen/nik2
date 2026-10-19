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
    expect(pfade.length).toBe(48);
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
  it("wird mit einer kurzen solange-Schleife gelöst, auf dem Ziel liegt keine Münze", () => {
    const text = readFileSync("public/levels/Spielwiese-Schleife.xml", "utf8");
    const { programmXml, welt } = leseWeltDatei(text);
    expect(programmXml).toContain('type="schleife"');
    for (const _ of new Interpreter(programmXml, welt).lauf());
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

describe("Startfeld der Beispiel-Level", () => {
  it("ist frei (nur Niki)", () => {
    for (const datei of ["Spielwiese.xml", "Spielwiese-Loesung.xml", "Spielwiese-Schleife.xml"]) {
      const { welt } = leseWeltDatei(readFileSync(`public/levels/${datei}`, "utf8"));
      const f = welt.felder[welt.start.x][welt.start.y];
      expect({ datei, mauer: f.mauer, ziel: f.ziel, scheiben: f.scheiben }).toEqual({ datei, mauer: false, ziel: false, scheiben: 0 });
    }
  });
});
