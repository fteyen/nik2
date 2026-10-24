import { describe, expect, it } from "vitest";
import { Interpreter } from "../src/interpreter";
import { KurzschriftFehler, vonKurzschrift, zuKurzschrift } from "../src/kurzschrift";
import { leereWelt } from "../src/world";

/** Hin und zurück: Kurzschrift → Blöcke → Kurzschrift. */
const rund = (s: string) => zuKurzschrift(vonKurzschrift(s));

describe("Kurzschrift", () => {
  it("versteht die Beispiele vom Arbeitsblatt", () => {
    expect(rund("falls(vf?) [dl gv]")).toBe("falls (vf?) [dl gv]");
    expect(rund("falls(nicht vf?) [dl gv dr gv gv dr gv]")).toBe("falls (nicht vf?) [dl gv dr gv gv dr gv]");
    expect(rund("dl gv dr gv falls(nicht rf?) [gv] falls(lf?) [dr gv]")).toBe("dl gv dr gv falls (nicht rf?) [gv] falls (lf?) [dr gv]");
    expect(rund("wh 2 [na gv gv dr] na gv whs(fb) [na]")).toBe("wh 2 [na gv gv dr] na gv whs (fb?) [na]");
    expect(rund("whs (vf?) [na gv] wh2 [dr] whs(rf?)[gv]")).toBe("whs (vf?) [na gv] wh 2 [dr] whs (rf?) [gv]");
    expect(rund("dl wh 3[] gv  dr")).toBe("dl wh 3 [] gv dr");
  });

  it("versteht die Tabelle „Nikis Befehle auf einen Blick“ (lg, befehl)", () => {
    expect(rund("gv dl dr na lg")).toBe("gv dl dr na lg");
    expect(rund("la")).toBe("lg");
    expect(rund("wh 4 [gv] whs(vf?) [gv] falls(fb?) [na]")).toBe("wh 4 [gv] whs (vf?) [gv] falls (fb?) [na]");
    expect(rund("falls(vf?) [gv] sonst [dl] whs(vf? und nicht fb?) [gv]")).toBe("falls (vf?) [gv] sonst [dl] whs (vf? und nicht fb?) [gv]");
    expect(rund("befehl umdrehen [dl dl] umdrehen")).toBe("befehl umdrehen [dl dl]  umdrehen");
    // weitere Beispiele aus dem Arbeitsheft „Programmieren mit Niki“
    expect(rund("whs(nicht fb?) [gv]")).toBe("whs (nicht fb?) [gv]");
    expect(rund("wh 4 [na gv] dr whs(vf?) [gv]")).toBe("wh 4 [na gv] dr whs (vf?) [gv]");
    expect(rund("wh 4 [na gv] na dr gv dr wh 4 [na gv] na dl gv")).toBe("wh 4 [na gv] na dr gv dr wh 4 [na gv] na dl gv");
    expect(rund("befehl reihe [whs (fb?) [na] gv] reihe")).toBe("befehl reihe [whs (fb?) [na] gv]  reihe");
  });

  it("kennt sonst, und/oder und eigene Anweisungen", () => {
    expect(rund("falls (fb? und hv?) mache [na] sonst [dl]")).toBe("falls (fb? und hv?) [na] sonst [dl]");
    expect(rund("whs (nicht (vf? oder lf?)) [dr]")).toBe("whs (nicht (vf? oder lf?)) [dr]");
    expect(rund("anweisung Ecke [dl gv dr] Ecke Ecke")).toBe("befehl Ecke [dl gv dr]  Ecke Ecke");
  });

  it("meldet Fehler mit Stelle", () => {
    expect(() => vonKurzschrift("gv wh [gv]")).toThrow(KurzschriftFehler);
    try {
      vonKurzschrift("gv falls (xx?) [gv]");
    } catch (e) {
      expect((e as KurzschriftFehler).position).toBe(10);
    }
    expect(() => vonKurzschrift("wh 2 [gv")).toThrow(/Schließen/);
  });

  it("erzeugt lauffähige Programme", () => {
    const w = leereWelt();
    w.felder[3][0].scheiben = 2;
    for (const _ of new Interpreter(vonKurzschrift("wh 3 [gv] whs (fb?) [na]"), w).lauf());
    expect(w.niki).toMatchObject({ x: 3, vorrat: 2 });
  });
});

describe("Kurzschrift mit Stellen", () => {
  it("kennt für jeden Block seinen Textbereich", async () => {
    const { zuKurzschriftMitStellen } = await import("../src/kurzschrift");
    const xml = '<xml><block type="programm"><next><block type="vorwaerts" id="a"><next><block type="controls_repeat_ext" id="w"><value name="TIMES"><shadow type="math_number"><field name="NUM">2</field></shadow></value><statement name="DO"><block type="nimmauf" id="n"></block></statement></block></next></block></next></block></xml>';
    const { text, stellen } = zuKurzschriftMitStellen(xml);
    expect(text).toBe("gv wh 2 [na]");
    const teil = (id: string) => text.slice(...stellen.get(id)!);
    expect([teil("a"), teil("w"), teil("n")]).toEqual(["gv", "wh 2 [na]", "na"]);
  });
});

describe("Kurzschrift Eingabeprüfung", () => {
  it("eingebaute Objekt-Namen sind keine Befehle", () => {
    for (const w of ["constructor", "__proto__", "toString"]) {
      let xml = "";
      try {
        xml = vonKurzschrift(w);
      } catch (e) {
        expect(e).toBeInstanceOf(KurzschriftFehler);
      }
      expect(xml).not.toContain("native code");
    }
    expect(() => vonKurzschrift("falls (constructor?) [gv]")).toThrow(KurzschriftFehler);
  });
  it("höchstens 99 Wiederholungen", () => {
    expect(vonKurzschrift("wh 500 [gv]")).toContain('<field name="NUM">99</field>');
  });
  it("neue Namen nur Buchstaben und höchstens 15, vorhandene bleiben", () => {
    expect(vonKurzschrift("anweisung sammle_alle_Zahnraeder [na] sammle_alle_Zahnraeder")).toContain('<field name="NAME">sammlealleZahnr</field>');
    expect(vonKurzschrift("befehl gangErkunden [dr gv] gangErkunden")).toContain('<field name="NAME">gangErkunden</field>');
    expect(vonKurzschrift("anweisung drehe_um [dl dl] drehe_um", ["drehe um"])).toContain('<field name="NAME">drehe um</field>');
  });
});
