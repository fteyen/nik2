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
