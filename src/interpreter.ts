// Führt ein Programm im Blockly-XML-Format des Originals Schritt für Schritt aus.
import { istFrei, linksVon, MAX_VORRAT, nachbar, rechtsVon, type Welt } from "./world";

export class NikiFehler extends Error {
  /** anstoss: Niki ist gegen eine Mauer oder an den Rand gefahren; mauer: das getroffene Mauerfeld. */
  constructor(
    message: string,
    readonly anstoss = false,
    readonly mauer?: [number, number],
  ) {
    super(message);
  }
  /** Der Block, bei dem der Fehler passiert ist (vom Interpreter gesetzt). */
  blockId?: string;
}

/** Ein Ausführungsschritt: die ID des Blocks, der gerade ausgeführt wurde. */
export type Schritt = string;

const MAX_TIEFE = 200;

function kinder(el: Element, tag: string, name?: string): Element[] {
  return Array.from(el.children).filter(
    (c) => c.localName === tag && (name === undefined || c.getAttribute("name") === name),
  );
}

function ersterBlock(el: Element | undefined): Element | undefined {
  return el ? Array.from(el.children).find((c) => c.localName === "block" || c.localName === "shadow") : undefined;
}

/** Per Rechtsklick deaktiviert: neueres Blockly schreibt disabled-reasons, älteres disabled="true". */
function deaktiviert(block: Element): boolean {
  return block.hasAttribute("disabled-reasons") || block.getAttribute("disabled") === "true";
}

function feld(block: Element, name: string): string {
  return kinder(block, "field", name)[0]?.textContent ?? "";
}

/** Welches Feld eine Abfrage ansieht: vorne, links, rechts oder Nikis eigenes Feld (für das Visier) */
export type AbfrageFeld = "v" | "l" | "r" | "h";

export class Interpreter {
  /** wird bei jeder Feld-Abfrage aufgerufen (nicht bei „hat Vorrat“ oder „Ziel erreicht“) */
  beiAbfrage?: (feld: AbfrageFeld) => void;
  private prozeduren = new Map<string, Element>();
  private start: Element;

  constructor(
    programmXml: string,
    private welt: Welt,
  ) {
    const doc = new DOMParser().parseFromString(programmXml, "text/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new NikiFehler("Programm kann nicht gelesen werden.");
    const bloecke = kinder(doc.documentElement, "block");
    for (const b of bloecke) {
      if (b.getAttribute("type") === "procedures_defnoreturn" && !deaktiviert(b)) this.prozeduren.set(feld(b, "NAME"), b);
    }
    const start = bloecke.find((b) => b.getAttribute("type") === "programm");
    if (!start) throw new NikiFehler("Startblock „Programm“ fehlt.");
    this.start = start;
  }

  /** Liefert nach jeder Anweisung einen Schritt; wirft NikiFehler bei unerlaubten Aktionen. */
  *lauf(): Generator<Schritt, void, void> {
    yield* this.folge(ersterBlock(kinder(this.start, "next")[0]), 0);
  }

  private *folge(block: Element | undefined, tiefe: number): Generator<Schritt, void, void> {
    while (block) {
      // Deaktivierte Bausteine samt Inhalt überspringen, die folgenden laufen weiter.
      if (!deaktiviert(block)) yield* this.anweisung(block, tiefe);
      block = ersterBlock(kinder(block, "next")[0]);
    }
  }

  private *rumpf(block: Element, name: string, tiefe: number): Generator<Schritt, void, void> {
    yield* this.folge(ersterBlock(kinder(block, "statement", name)[0]), tiefe);
  }

  private *anweisung(block: Element, tiefe: number): Generator<Schritt, void, void> {
    try {
      yield* this.anweisungOhneFehlerort(block, tiefe);
    } catch (e) {
      // innerster Block gewinnt: nur setzen, wenn noch keiner eingetragen ist
      if (e instanceof NikiFehler && !e.blockId) e.blockId = block.getAttribute("id") ?? undefined;
      throw e;
    }
  }

  private *anweisungOhneFehlerort(block: Element, tiefe: number): Generator<Schritt, void, void> {
    const w = this.welt;
    const n = w.niki;
    const id = block.getAttribute("id") ?? "";
    switch (block.getAttribute("type")) {
      case "vorwaerts": {
        if (!nachbar(n.x, n.y, n.richtung)) throw new NikiFehler("Niki ist an den Rand gestoßen.", true);
        if (!istFrei(w, n.richtung)) throw new NikiFehler("Niki ist gegen eine Mauer gefahren.", true, nachbar(n.x, n.y, n.richtung)!);
        [n.x, n.y] = nachbar(n.x, n.y, n.richtung)!;
        yield id;
        return;
      }
      case "drehelinks":
        n.richtung = linksVon(n.richtung);
        yield id;
        return;
      case "dreherechts":
        n.richtung = rechtsVon(n.richtung);
        yield id;
        return;
      case "nimmauf": {
        const f = w.felder[n.x][n.y];
        if (f.scheiben <= 0) throw new NikiFehler("Hier liegt nichts zum Aufnehmen.");
        if (n.vorrat >= MAX_VORRAT) throw new NikiFehler("Der Vorrat ist voll.");
        f.scheiben--;
        n.vorrat++;
        yield id;
        return;
      }
      case "legeab": {
        if (n.vorrat <= 0) throw new NikiFehler("Niki hat keinen Vorrat mehr.");
        if (w.felder[n.x][n.y].ziel) throw new NikiFehler("Auf das Ziel kann Niki kein Zahnrad legen.");
        n.vorrat--;
        w.felder[n.x][n.y].scheiben++;
        yield id;
        return;
      }
      case "if":
        if (this.bedingung(block, "if0")) yield* this.rumpf(block, "do0", tiefe);
        return;
      case "ifelse":
        yield* this.rumpf(block, this.bedingung(block, "if0") ? "do0" : "else0", tiefe);
        return;
      case "controls_repeat_ext": {
        const anzahl = Math.max(0, Math.floor(this.zahl(block, "TIMES")));
        for (let i = 0; i < anzahl; i++) yield* this.rumpf(block, "DO", tiefe);
        return;
      }
      case "schleife":
        while (this.bedingung(block, "bedingung")) {
          yield* this.rumpf(block, "anweisung", tiefe);
          yield id; // auch eine leere Schleife bleibt so unterbrechbar
        }
        return;
      case "procedures_callnoreturn": {
        const name = kinder(block, "mutation")[0]?.getAttribute("name") ?? "";
        const def = this.prozeduren.get(name);
        if (!def) throw new NikiFehler(`Die Anweisung „${name}“ gibt es nicht.`);
        if (tiefe >= MAX_TIEFE) throw new NikiFehler("Zu viele verschachtelte Aufrufe eigener Anweisungen.");
        yield* this.rumpf(def, "STACK", tiefe + 1);
        return;
      }
      default:
        throw new NikiFehler(`Unbekannter Block „${block.getAttribute("type")}“.`);
    }
  }

  private wert(block: Element, name: string): Element | undefined {
    const b = ersterBlock(kinder(block, "value", name)[0]);
    return b && !deaktiviert(b) ? b : undefined;
  }

  private zahl(block: Element, name: string): number {
    const b = this.wert(block, name);
    return b ? Number(feld(b, "NUM")) || 0 : 0;
  }

  private bedingung(block: Element, name: string): boolean {
    const b = this.wert(block, name);
    if (!b) throw new NikiFehler("Eine Bedingung fehlt.");
    return this.pruefe(b);
  }

  private pruefe(b: Element): boolean {
    const w = this.welt;
    const n = w.niki;
    switch (b.getAttribute("type")) {
      case "vornefrei":
        this.beiAbfrage?.("v");
        return istFrei(w, n.richtung);
      case "linksfrei":
        this.beiAbfrage?.("l");
        return istFrei(w, linksVon(n.richtung));
      case "rechtsfrei":
        this.beiAbfrage?.("r");
        return istFrei(w, rechtsVon(n.richtung));
      case "feldbelegt":
        this.beiAbfrage?.("h");
        return w.felder[n.x][n.y].scheiben > 0;
      case "hatvorrat":
        return n.vorrat > 0;
      case "zielerreicht":
        return w.felder[n.x][n.y].ziel;
      case "logic_negate":
        return !this.bedingung(b, "BOOL");
      case "logic_operation": {
        const a = this.bedingung(b, "A");
        if (feld(b, "OP") === "OR") return a || this.bedingung(b, "B");
        return a && this.bedingung(b, "B");
      }
      case "logic_boolean":
        return feld(b, "BOOL") === "TRUE";
      default:
        throw new NikiFehler(`Unbekannte Bedingung „${b.getAttribute("type")}“.`);
    }
  }
}
