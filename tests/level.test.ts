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
    expect(pfade.length).toBe(47);
    for (const pfad of pfade) expect(() => leseWeltDatei(readFileSync(`public/levels/${pfad}`, "utf8"))).not.toThrow();
  });
});
