// Kurzschreibweise vom Arbeitsblatt, z. B. „wh 4 [na gv] dr whs(vf?) [gv]“, in beide Richtungen:
// Blockly-XML → Kurzschrift (Anzeige) und Kurzschrift → Blockly-XML (Eingabe).
//
//   gv dl dr na lg                 gehe vor, drehe links/rechts, nimm auf, lege ab (das alte „la“ wird weiter gelesen)
//   wh 3 [ … ]                     Zählschleife
//   whs (Bedingung) [ … ]          solange … wiederhole
//   falls (Bedingung) [mache] [ … ] [sonst [ … ]]
//   befehl Name [ … ]              eigene Anweisung definieren; Aufruf einfach mit Name (früher „anweisung“)
//   Bedingungen: vf? lf? rf? fb? hv? ze?, nicht …, … und …, … oder …, Klammern

import { anweisungsName, MAX_WIEDERHOLUNGEN } from "./namen";

export class KurzschriftFehler extends Error {
  constructor(
    message: string,
    readonly position: number,
  ) {
    super(message);
  }
}

// ohne Prototyp: „constructor“ oder „__proto__“ dürfen keine eingebauten Eigenschaften treffen
const tabelle = (o: Record<string, string>): Record<string, string> => Object.assign(Object.create(null) as Record<string, string>, o);
const ANWEISUNGEN: Record<string, string> = tabelle({ gv: "vorwaerts", dl: "drehelinks", dr: "dreherechts", na: "nimmauf", lg: "legeab" });
const ABFRAGEN: Record<string, string> = tabelle({
  vf: "vornefrei",
  lf: "linksfrei",
  rf: "rechtsfrei",
  fb: "feldbelegt",
  hv: "hatvorrat",
  ze: "zielerreicht",
});
const KUERZEL_VON = tabelle(Object.fromEntries(Object.entries(ANWEISUNGEN).map(([k, v]) => [v, k])));
// „lege ab“ hieß früher „la“ (Fabian 24.10.2026: jetzt „lg“); beim Einlesen gilt beides, angezeigt wird „lg“
ANWEISUNGEN.la = "legeab";
const ABFRAGE_VON = tabelle(Object.fromEntries(Object.entries(ABFRAGEN).map(([k, v]) => [v, k])));
// „befehl“ wie auf dem Arbeitsblatt „Nikis Befehle auf einen Blick“; das frühere „anweisung“ wird weiter gelesen
const SCHLUESSELWOERTER = new Set(["wh", "whs", "falls", "mache", "sonst", "nicht", "und", "oder", "befehl", "anweisung"]);

// ---------- Blöcke → Kurzschrift ----------

function kinder(el: Element, tag: string, name?: string): Element[] {
  return Array.from(el.children).filter((c) => c.localName === tag && (name === undefined || c.getAttribute("name") === name));
}
function erster(el: Element | undefined): Element | undefined {
  return el ? Array.from(el.children).find((c) => c.localName === "block" || c.localName === "shadow") : undefined;
}
function feld(b: Element, name: string): string {
  return kinder(b, "field", name)[0]?.textContent ?? "";
}
function deaktiviert(b: Element): boolean {
  return b.hasAttribute("disabled-reasons") || b.getAttribute("disabled") === "true";
}

// Jede Anweisung wird beim Erzeugen in Steuerzeichen mit ihrer Block-ID eingefasst; zuKurzschriftMitStellen
// entfernt sie wieder und merkt sich dabei, welcher Textbereich zu welchem Block gehört.
const AUF = "";
const ID_ENDE = "";
const ZU = "";

function folgeText(b: Element | undefined): string {
  const teile: string[] = [];
  for (; b; b = erster(kinder(b, "next")[0])) {
    if (!deaktiviert(b)) teile.push(`${AUF}${b.getAttribute("id") ?? ""}${ID_ENDE}${anweisungText(b)}${ZU}`);
  }
  return teile.join(" ");
}

function rumpfText(b: Element, name: string): string {
  const innen = folgeText(erster(kinder(b, "statement", name)[0]));
  return innen ? `[${innen}]` : "[]";
}

function bedingungText(b: Element | undefined, innen = false): string {
  if (!b || deaktiviert(b)) return "?";
  const typ = b.getAttribute("type") ?? "";
  if (ABFRAGE_VON[typ]) return `${ABFRAGE_VON[typ]}?`;
  if (typ === "logic_negate") return `nicht ${bedingungText(erster(kinder(b, "value", "BOOL")[0]), true)}`;
  if (typ === "logic_operation") {
    const op = feld(b, "OP") === "OR" ? "oder" : "und";
    const s = `${bedingungText(erster(kinder(b, "value", "A")[0]), true)} ${op} ${bedingungText(erster(kinder(b, "value", "B")[0]), true)}`;
    return innen ? `(${s})` : s;
  }
  return "?";
}

function anweisungText(b: Element): string {
  const typ = b.getAttribute("type") ?? "";
  const wert = (name: string) => erster(kinder(b, "value", name)[0]);
  if (KUERZEL_VON[typ]) return KUERZEL_VON[typ];
  switch (typ) {
    case "controls_repeat_ext": {
      const zahl = wert("TIMES");
      return `wh ${zahl ? feld(zahl, "NUM") || "0" : "0"} ${rumpfText(b, "DO")}`;
    }
    case "schleife":
      return `whs (${bedingungText(wert("bedingung"))}) ${rumpfText(b, "anweisung")}`;
    case "if":
      return `falls (${bedingungText(wert("if0"))}) ${rumpfText(b, "do0")}`;
    case "ifelse":
      return `falls (${bedingungText(wert("if0"))}) ${rumpfText(b, "do0")} sonst ${rumpfText(b, "else0")}`;
    case "procedures_callnoreturn":
      return kinder(b, "mutation")[0]?.getAttribute("name") ?? "?";
    default:
      return `?${typ}`;
  }
}

/** Das Programm (und die eigenen Anweisungen) eines Blockly-XML in Kurzschrift. */
export function zuKurzschrift(programmXml: string): string {
  return zuKurzschriftMitStellen(programmXml).text;
}

/** Wie zuKurzschrift, zusätzlich für jede Block-ID der Bereich [von, bis) im Text. */
export function zuKurzschriftMitStellen(programmXml: string): { text: string; stellen: Map<string, [number, number]> } {
  const roh = kurzschriftRoh(programmXml);
  const stellen = new Map<string, [number, number]>();
  const offen: [string, number][] = [];
  let text = "";
  for (let i = 0; i < roh.length; i++) {
    const c = roh[i];
    if (c === AUF) {
      const ende = roh.indexOf(ID_ENDE, i);
      offen.push([roh.slice(i + 1, ende), text.length]);
      i = ende;
    } else if (c === ZU) {
      const [id, von] = offen.pop()!;
      if (id) stellen.set(id, [von, text.length]);
    } else {
      text += c;
    }
  }
  return { text, stellen };
}

function kurzschriftRoh(programmXml: string): string {
  const doc = new DOMParser().parseFromString(programmXml, "text/xml");
  const bloecke = kinder(doc.documentElement, "block");
  const teile: string[] = [];
  for (const b of bloecke) {
    if (b.getAttribute("type") === "procedures_defnoreturn" && !deaktiviert(b)) {
      teile.push(`befehl ${feld(b, "NAME").replace(/\s+/g, "_")} ${rumpfText(b, "STACK")}`);
    }
  }
  const start = bloecke.find((b) => b.getAttribute("type") === "programm");
  if (start) teile.push(folgeText(erster(kinder(start, "next")[0])));
  return teile.filter(Boolean).join("  ");
}

// ---------- Kurzschrift → Blöcke ----------

interface Wort {
  text: string;
  pos: number;
}

function zerlege(eingabe: string): Wort[] {
  const woerter: Wort[] = [];
  // Wörter und Zahlen getrennt, damit auch „wh2“ und „whs(vf)“ verstanden werden.
  const muster = /([A-Za-zÄÖÜäöüß_]+)|(\d+)|([()[\]?])|(\S)/g;
  for (let m; (m = muster.exec(eingabe)); ) {
    if (m[4]) throw new KurzschriftFehler(`Unbekanntes Zeichen „${m[4]}“.`, m.index);
    woerter.push({ text: m[0], pos: m.index });
  }
  return woerter;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

class Leser {
  private i = 0;
  readonly definitionen: string[] = [];
  readonly namen = new Set<string>();

  constructor(
    private woerter: Wort[],
    private laenge: number,
    /** Namen, die es im Arbeitsbereich schon gibt (Schreibweise der Kurzschrift); sie bleiben unverändert. */
    private bekannt: Set<string> = new Set(),
  ) {}

  /** Neue Namen: nur Buchstaben, höchstens 10 (Leerzeichen und Unterstriche fallen weg). */
  private name(text: string): string {
    return this.bekannt.has(text.toLowerCase()) ? text.replace(/_/g, " ") : anweisungsName(text) || text.replace(/_/g, " ");
  }

  private sieh(): Wort | undefined {
    return this.woerter[this.i];
  }
  private klein(): string {
    return this.sieh()?.text.toLowerCase() ?? "";
  }
  private pos(): number {
    return this.sieh()?.pos ?? this.laenge;
  }
  private nimm(): Wort {
    const w = this.woerter[this.i++];
    if (!w) throw new KurzschriftFehler("Die Eingabe hört zu früh auf.", this.laenge);
    return w;
  }
  private erwarte(text: string, wofuer: string): void {
    if (this.klein() !== text) throw new KurzschriftFehler(`Hier fehlt „${text}“ ${wofuer}.`, this.pos());
    this.i++;
  }

  /** Liest Anweisungen bis zum Ende oder bis „]“ und gibt sie als verkettete Blöcke zurück. */
  folge(imBlock: boolean): string {
    const bloecke: string[] = [];
    while (this.sieh() && !(imBlock && this.klein() === "]")) {
      const b = this.anweisung();
      if (b) bloecke.push(b);
    }
    // Jeden Block über <next> an den folgenden hängen (vor seinem letzten </block>).
    const ende = "</block>";
    return bloecke.reduceRight((rest, b) => (rest ? `${b.slice(0, -ende.length)}<next>${rest}</next>${ende}` : b), "");
  }

  private rumpf(): string {
    this.erwarte("[", "für den Anfang des Blocks");
    const innen = this.folge(true);
    this.erwarte("]", "zum Schließen des Blocks");
    return innen;
  }

  private anweisung(): string | null {
    const w = this.nimm();
    const k = w.text.toLowerCase();
    if (ANWEISUNGEN[k]) return `<block type="${ANWEISUNGEN[k]}"></block>`;
    if (k === "wh") {
      const zahl = this.nimm();
      if (!/^\d+$/.test(zahl.text)) throw new KurzschriftFehler("Nach „wh“ muss eine Zahl stehen.", zahl.pos);
      const innen = this.rumpf();
      return `<block type="controls_repeat_ext"><value name="TIMES"><shadow type="math_number"><field name="NUM">${Math.min(MAX_WIEDERHOLUNGEN, Number(zahl.text))}</field></shadow></value>${innen ? `<statement name="DO">${innen}</statement>` : ""}</block>`;
    }
    if (k === "whs") {
      const bed = this.klammerBedingung("whs");
      const innen = this.rumpf();
      return `<block type="schleife"><value name="bedingung">${bed}</value>${innen ? `<statement name="anweisung">${innen}</statement>` : ""}</block>`;
    }
    if (k === "falls") {
      const bed = this.klammerBedingung("falls");
      if (this.klein() === "mache") this.i++;
      const dann = this.rumpf();
      if (this.klein() === "sonst") {
        this.i++;
        const sonst = this.rumpf();
        return `<block type="ifelse"><value name="if0">${bed}</value>${dann ? `<statement name="do0">${dann}</statement>` : ""}${sonst ? `<statement name="else0">${sonst}</statement>` : ""}</block>`;
      }
      return `<block type="if"><value name="if0">${bed}</value>${dann ? `<statement name="do0">${dann}</statement>` : ""}</block>`;
    }
    if (k === "befehl" || k === "anweisung") {
      const name = this.nimm();
      if (!/^[A-Za-zÄÖÜäöüß_]+$/.test(name.text) || SCHLUESSELWOERTER.has(name.text.toLowerCase()) || ANWEISUNGEN[name.text.toLowerCase()]) {
        throw new KurzschriftFehler("Nach „anweisung“ muss ein Name stehen.", name.pos);
      }
      const innen = this.rumpf();
      const nameXml = esc(this.name(name.text));
      this.namen.add(name.text.toLowerCase());
      this.definitionen.push(
        `<block type="procedures_defnoreturn"><field name="NAME">${nameXml}</field>${innen ? `<statement name="STACK">${innen}</statement>` : ""}</block>`,
      );
      return null;
    }
    if (/^[A-Za-zÄÖÜäöüß_]+$/.test(w.text) && !SCHLUESSELWOERTER.has(k)) {
      return `<block type="procedures_callnoreturn"><mutation name="${esc(this.name(w.text))}"></mutation></block>`;
    }
    throw new KurzschriftFehler(`„${w.text}“ ist hier keine Anweisung.`, w.pos);
  }

  private klammerBedingung(wofuer: string): string {
    this.erwarte("(", `nach „${wofuer}“`);
    const b = this.oder();
    this.erwarte(")", "zum Schließen der Bedingung");
    return b;
  }

  private oder(): string {
    let links = this.und();
    while (this.klein() === "oder") {
      this.i++;
      links = `<block type="logic_operation"><field name="OP">OR</field><value name="A">${links}</value><value name="B">${this.und()}</value></block>`;
    }
    return links;
  }

  private und(): string {
    let links = this.einzeln();
    while (this.klein() === "und") {
      this.i++;
      links = `<block type="logic_operation"><field name="OP">AND</field><value name="A">${links}</value><value name="B">${this.einzeln()}</value></block>`;
    }
    return links;
  }

  private einzeln(): string {
    const w = this.nimm();
    const k = w.text.toLowerCase();
    if (k === "nicht") return `<block type="logic_negate"><value name="BOOL">${this.einzeln()}</value></block>`;
    if (k === "(") {
      const b = this.oder();
      this.erwarte(")", "zum Schließen der Klammer");
      return b;
    }
    if (ABFRAGEN[k]) {
      if (this.klein() === "?") this.i++;
      return `<block type="${ABFRAGEN[k]}"></block>`;
    }
    throw new KurzschriftFehler(`„${w.text}“ ist keine Bedingung (erlaubt: vf? lf? rf? fb? hv? ze?).`, w.pos);
  }
}

/** Art eines Worts für die Farben im Kurzschrift-Feld (wie die Kategorien der Blöcke). */
export function wortArt(wort: string): "anweisung" | "abfrage" | "schleife" | "verzweigung" | "logik" | "eigene" {
  const k = wort.toLowerCase().replace(/\?$/, "");
  if (ANWEISUNGEN[k]) return "anweisung";
  if (ABFRAGEN[k]) return "abfrage";
  if (k === "wh" || k === "whs") return "schleife";
  if (k === "falls" || k === "sonst" || k === "mache") return "verzweigung";
  if (k === "nicht" || k === "und" || k === "oder") return "logik";
  return "eigene"; // befehl, anweisung und die Namen eigener Anweisungen
}

/** Wandelt Kurzschrift in Blockly-XML um; wirft KurzschriftFehler mit Position bei Fehlern. */
export function vonKurzschrift(eingabe: string, bekannt: string[] = []): string {
  const leser = new Leser(zerlege(eingabe), eingabe.length, new Set(bekannt.map((n) => n.replace(/\s+/g, "_").toLowerCase())));
  const programm = leser.folge(false);
  const start = `<block type="programm" deletable="false" x="20" y="20">${programm ? `<next>${programm}</next>` : ""}</block>`;
  const defs = leser.definitionen.map((d, i) => d.replace("<block ", `<block x="${320 + 20 * i}" y="${20 + 140 * i}" `));
  return `<xml xmlns="https://developers.google.com/blockly/xml">${start}${defs.join("")}</xml>`;
}
