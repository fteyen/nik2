// Blockdefinitionen mit den Blocktypen des Originals, damit Dateien austauschbar bleiben.
import * as Blockly from "blockly/core";

// Farben wie in der Programmierumgebung auf niki.net-schulbuch.de.
const ANWEISUNG = "#f0ad4e";
const ABFRAGE = "#5b80a5";
const STEUERUNG = "#5b80a5";
const SCHLEIFE = "#5ba55b";
const EIGENE = "#995ba5";
const PROGRAMM = "#5ba574";

const anweisung = (type: string, text: string) => ({
  type,
  message0: text,
  previousStatement: null,
  nextStatement: null,
  colour: ANWEISUNG,
});

const abfrage = (type: string, text: string) => ({ type, message0: text, output: "Boolean", colour: ABFRAGE });

export function definiereBloecke(): void {
  Blockly.common.defineBlocksWithJsonArray([
    { type: "programm", message0: "Programm", nextStatement: null, colour: PROGRAMM },
    anweisung("vorwaerts", "gehe vor"),
    anweisung("drehelinks", "drehe links"),
    anweisung("dreherechts", "drehe rechts"),
    anweisung("nimmauf", "nimm auf"),
    anweisung("legeab", "lege ab"),
    abfrage("vornefrei", "vorne frei"),
    abfrage("linksfrei", "links frei"),
    abfrage("rechtsfrei", "rechts frei"),
    abfrage("feldbelegt", "Feld belegt"),
    abfrage("hatvorrat", "hat Vorrat"),
    abfrage("zielerreicht", "Ziel erreicht"),
    {
      type: "if",
      message0: "wenn %1 dann %2",
      args0: [
        { type: "input_value", name: "if0", check: "Boolean" },
        { type: "input_statement", name: "do0" },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: STEUERUNG,
    },
    {
      type: "ifelse",
      message0: "wenn %1 dann %2 sonst %3",
      args0: [
        { type: "input_value", name: "if0", check: "Boolean" },
        { type: "input_statement", name: "do0" },
        { type: "input_statement", name: "else0" },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: STEUERUNG,
    },
    {
      type: "schleife",
      message0: "solange %1 wiederhole %2",
      args0: [
        { type: "input_value", name: "bedingung", check: "Boolean" },
        { type: "input_statement", name: "anweisung" },
      ],
      previousStatement: null,
      nextStatement: null,
      colour: SCHLEIFE,
    },
  ]);
}

const block = (type: string, extra: object = {}) => ({ kind: "block", type, ...extra });

export const werkzeugkasten = {
  kind: "categoryToolbox",
  contents: [
    {
      kind: "category",
      name: "Anweisungen",
      colour: ANWEISUNG,
      contents: ["vorwaerts", "drehelinks", "dreherechts", "nimmauf", "legeab"].map((t) => block(t)),
    },
    {
      kind: "category",
      name: "Abfragen",
      colour: ABFRAGE,
      contents: [
        ...["vornefrei", "linksfrei", "rechtsfrei", "feldbelegt", "hatvorrat", "zielerreicht"].map((t) => block(t)),
        block("logic_negate"),
        block("logic_operation", { fields: { OP: "AND" } }),
        block("logic_operation", { fields: { OP: "OR" } }),
      ],
    },
    { kind: "category", name: "Verzweigungen", colour: STEUERUNG, contents: [block("if"), block("ifelse")] },
    {
      kind: "category",
      name: "Schleifen",
      colour: SCHLEIFE,
      contents: [
        block("controls_repeat_ext", { inputs: { TIMES: { shadow: { type: "math_number", fields: { NUM: 2 } } } } }),
        block("schleife"),
      ],
    },
    { kind: "category", name: "Eigene Anweisungen", colour: EIGENE, custom: "NIKI_ANWEISUNGEN" },
  ],
};

/** Eigene Anweisungen wie im Original: nur „definieren“ (ohne Rückgabe) und je ein Aufruf pro Anweisung. */
export function registriereEigeneAnweisungen(workspace: Blockly.WorkspaceSvg): void {
  workspace.registerToolboxCategoryCallback("NIKI_ANWEISUNGEN", (ws) => {
    const [ohneRueckgabe] = Blockly.Procedures.allProcedures(ws);
    return [
      block("procedures_defnoreturn", { fields: { NAME: "neu" } }),
      ...ohneRueckgabe.map(([name]) => block("procedures_callnoreturn", { extraState: { name } })),
      // Eigene Anweisungen als Datei sichern oder laden (Rückrufe in main.ts)
      ...(ohneRueckgabe.length ? [{ kind: "button", text: "💾 Datei sichern", callbackKey: "ANWEISUNGEN_SICHERN" }] : []),
      { kind: "button", text: "📂 Datei laden", callbackKey: "ANWEISUNGEN_LADEN" },
      { kind: "button", text: "⭐ Eigene Anweisungen laden", callbackKey: "ANWEISUNGEN_MEINE" },
    ] as Blockly.utils.toolbox.FlyoutItemInfoArray;
  });
}

/** Kürzere Texte, damit die Blockauswahl schmal bleibt. Nach Blockly.setLocale aufrufen. */
export function passeBlockTexteAn(): void {
  Blockly.Msg["CONTROLS_REPEAT_TITLE"] = "wiederhole %1×"; // kurz, damit die Blockspalte schmal bleibt
  Blockly.Msg["CONTROLS_REPEAT_INPUT_DO"] = "";
  Blockly.Msg["PROCEDURES_DEFNORETURN_TITLE"] = "Anweisung";
  Blockly.Msg["PROCEDURES_DEFNORETURN_PROCEDURE"] = "neu";
  // Ohne Kommentar-Symbol am Definieren-Block.
  Blockly.Msg["PROCEDURES_DEFNORETURN_COMMENT"] = "";

  // Niki-Anweisungen haben keine Parameter, daher ohne Zahnrad zum Hinzufügen.
  const def = Blockly.Blocks["procedures_defnoreturn"];
  const init = def.init;
  def.init = function (this: Blockly.Block) {
    init.call(this);
    if (this.hasIcon(Blockly.icons.IconType.MUTATOR)) this.removeIcon(Blockly.icons.IconType.MUTATOR);
  };
}
