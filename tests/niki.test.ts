import { describe, expect, it } from "vitest";
import { Interpreter, NikiFehler } from "../src/interpreter";
import { leereWelt, type Welt } from "../src/world";
import { leseWeltDatei, schreibeWeltDatei } from "../src/worldFile";

function programm(inhalt: string, ns = "http://www.w3.org/1999/xhtml", extra = ""): string {
  return `<xml xmlns="${ns}"><block type="programm" id="p" deletable="false"><next>${inhalt}</next></block>${extra}</xml>`;
}

function fuehreAus(xml: string, w: Welt): number {
  let schritte = 0;
  for (const _ of new Interpreter(xml, w).lauf()) if (++schritte > 10_000) throw new Error("Endlosschleife");
  return schritte;
}

describe("Welt-Datei", () => {
  it("liest das Original-Format mit Text-Vorrat und ohne pilz", () => {
    const felder = Array.from({ length: 15 }, (_, x) =>
      Array.from({ length: 15 }, (_, y) => ({ xp: x, yp: y, niki: 0, mauer: x === 2 && y === 3 ? 1 : 0, ziel: 0, scheiben: x === 1 ? 2 : 0 })),
    );
    const text =
      programm("") +
      JSON.stringify({ nikiX: 4, nikiY: 5, zielX: -1, zielY: -1, anfNikiX: 1, anfNikiY: 1, felder, richtung: 1, anfRichtung: 0, anzahl: "20", bildsrc: "niki0.png" });
    const { welt, programmXml } = leseWeltDatei(text);
    expect(programmXml.startsWith("<xml")).toBe(true);
    expect(welt.start).toEqual({ x: 1, y: 1, richtung: 0, vorrat: 20 });
    expect(welt.niki).toMatchObject({ x: 4, y: 5, richtung: 1 });
    expect(welt.felder[2][3].mauer).toBe(true);
    expect(welt.felder[1][7].scheiben).toBe(2);
  });

  it("bleibt beim Sichern und Wiederöffnen gleich", () => {
    const w = leereWelt();
    w.felder[3][4].mauer = true;
    w.felder[5][5].ziel = true;
    w.felder[6][2].scheiben = 4;
    w.start = { x: 2, y: 2, richtung: 3, vorrat: 7 };
    w.niki = { ...w.start };
    const xml = programm('<block type="vorwaerts" id="a"></block>');
    const zurueck = leseWeltDatei(schreibeWeltDatei({ programmXml: xml, welt: w }));
    expect(zurueck.welt).toEqual(w);
    expect(zurueck.programmXml).toBe(xml);
  });
});

describe("Interpreter", () => {
  it("fährt mit solange bis zur Mauer (beide Namensräume)", () => {
    for (const ns of ["http://www.w3.org/1999/xhtml", "https://developers.google.com/blockly/xml"]) {
      const w = leereWelt();
      w.felder[5][0].mauer = true;
      const xml = programm(
        '<block type="schleife" id="s"><value name="bedingung"><block type="vornefrei"></block></value><statement name="anweisung"><block type="vorwaerts" id="v"></block></statement></block>',
        ns,
      );
      fuehreAus(xml, w);
      expect(w.niki.x).toBe(4);
    }
  });

  it("meldet einen Fehler an der Mauer", () => {
    const w = leereWelt();
    w.niki.richtung = 3; // Norden, dort ist der Rand
    expect(() => fuehreAus(programm('<block type="vorwaerts"></block>'), w)).toThrow(NikiFehler);
  });

  it("führt eigene Anweisungen, wiederhole und wenn … sonst aus", () => {
    const w = leereWelt();
    w.niki.vorrat = 1;
    w.felder[2][0].scheiben = 1;
    const def =
      '<block type="procedures_defnoreturn"><field name="NAME">zwei</field><statement name="STACK">' +
      '<block type="controls_repeat_ext"><value name="TIMES"><shadow type="math_number"><field name="NUM">2</field></shadow></value>' +
      '<statement name="DO"><block type="vorwaerts"></block></statement></block></statement></block>';
    const xml = programm(
      '<block type="procedures_callnoreturn"><mutation name="zwei"></mutation><next>' +
        '<block type="ifelse"><value name="if0"><block type="logic_operation"><field name="OP">AND</field>' +
        '<value name="A"><block type="feldbelegt"></block></value><value name="B"><block type="hatvorrat"></block></value></block></value>' +
        '<statement name="do0"><block type="nimmauf"></block></statement><statement name="else0"><block type="legeab"></block></statement></block>' +
        "</next></block>",
      undefined,
      def,
    );
    fuehreAus(xml, w);
    expect(w.niki).toMatchObject({ x: 2, y: 0, vorrat: 2 });
    expect(w.felder[2][0].scheiben).toBe(0);
  });

  it("dreht links und rechts", () => {
    const w = leereWelt();
    fuehreAus(programm('<block type="drehelinks"><next><block type="drehelinks"><next><block type="dreherechts"></block></next></block></next></block>'), w);
    expect(w.niki.richtung).toBe(3); // einmal links = Norden
  });
});

describe("Deaktivierte Bausteine", () => {
  it("werden samt Inhalt übersprungen, die folgenden laufen weiter", () => {
    for (const attr of ['disabled-reasons="MANUALLY_DISABLED"', 'disabled="true"']) {
      const w = leereWelt();
      const xml = programm(
        `<block type="controls_repeat_ext" ${attr}><value name="TIMES"><shadow type="math_number"><field name="NUM">3</field></shadow></value>` +
          '<statement name="DO"><block type="vorwaerts"></block></statement>' +
          '<next><block type="drehelinks"></block></next></block>',
      );
      fuehreAus(xml, w);
      expect(w.niki).toMatchObject({ x: 0, richtung: 3 });
    }
  });
});

describe("Markierte Felder", () => {
  it("werden nicht gespeichert, ältere Dateien mit Markierung lassen sich lesen", () => {
    const w = leereWelt();
    w.felder[4][5].markiert = true;
    const text = schreibeWeltDatei({ programmXml: programm(""), welt: w });
    expect(text).not.toContain("markiert");
    const alt = text.replace(/("xp":4,"yp":5,[^}]*)}/, "$1,\"markiert\":1}");
    expect(alt).toContain("markiert");
    expect(leseWeltDatei(alt).welt.felder[4][5].markiert).toBe(true);
  });
  it("Vorrat in Dateien höchstens 99", () => {
    const w = leereWelt();
    w.start.vorrat = 500;
    const text = schreibeWeltDatei({ programmXml: programm(""), welt: w });
    expect(leseWeltDatei(text).welt.start.vorrat).toBe(99);
  });
});

describe("Ziel ohne Münzen", () => {
  it("lege ab auf dem Ziel ist ein Fehler", () => {
    const w = leereWelt();
    w.felder[0][0].ziel = true;
    w.niki.vorrat = 1;
    expect(() => fuehreAus(programm('<block type="legeab"></block>'), w)).toThrow(/Ziel/);
  });
});
