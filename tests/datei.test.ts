// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { erkenneDatei } from "../src/worldFile";

describe("Dateiprüfung", () => {
  it("erkennt Welten, Anweisungen, Programme und Fremdes", () => {
    expect(erkenneDatei(readFileSync("public/levels/AB2/niki1.xml", "utf8")).art).toBe("welt");
    expect(erkenneDatei(readFileSync("public/levels/Spielwiese-Loesung.xml", "utf8")).art).toBe("welt");
    const anweisung = '<xml xmlns="https://developers.google.com/blockly/xml"><block type="procedures_defnoreturn"><field name="NAME">Ecke</field></block></xml>';
    expect(erkenneDatei(anweisung)).toMatchObject({ art: "anweisungen", anzahlAnweisungen: 1 });
    expect(erkenneDatei('<xml><block type="programm"></block></xml>').art).toBe("programm");
    expect(erkenneDatei("Hallo Welt").art).toBe("unbekannt");
    expect(erkenneDatei('<xml><block type="programm"></xml>{"felder":[]}').art).toBe("unbekannt");
    expect(erkenneDatei('<xml><block type="programm"></block></xml>{kaputt').art).toBe("unbekannt");
    expect(erkenneDatei('<xml><block type="programm"></block></xml>{"a":1}').art).toBe("unbekannt");
  });
});

it("erkennt alle mitgelieferten Level als Welt", () => {
  const index = JSON.parse(readFileSync("public/levels/index.json", "utf8")) as { gruppen: { levels: { pfad: string }[] }[] };
  for (const { pfad } of index.gruppen.flatMap((g) => g.levels)) expect(erkenneDatei(readFileSync(`public/levels/${pfad}`, "utf8")).art, pfad).toBe("welt");
});
