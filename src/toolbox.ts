// Durchgehende Blockleiste: alle Kategorien untereinander, getrennt durch eine farbige Linie.
import * as Blockly from "blockly";
import { ContinuousFlyout, ContinuousToolbox, registerContinuousToolbox } from "@blockly/continuous-toolbox";
import { registriereEigeneAnweisungen, werkzeugkasten } from "./blocks";

const DEFINITION = "procedures_defnoreturn";

function betrifftEigeneAnweisung(workspace: Blockly.WorkspaceSvg, e: Blockly.Events.Abstract): boolean {
  if (e instanceof Blockly.Events.BlockCreate) return e.json?.type === DEFINITION;
  if (e instanceof Blockly.Events.BlockDelete) return e.oldJson?.type === DEFINITION;
  if (e instanceof Blockly.Events.BlockChange) return workspace.getBlockById(e.blockId ?? "")?.type === DEFINITION;
  return false;
}

/** Hintergrund der Blockleiste leicht in der Farbe der Kategorie (style.css: --kategorie-farbe, mit sanftem Übergang) */
function faerbe(kategorie: Blockly.ISelectableToolboxItem | null): void {
  const farbe = (kategorie as unknown as { getColour?: () => string } | null)?.getColour?.();
  if (farbe) document.getElementById("programm")?.style.setProperty("--kategorie-farbe", farbe);
}

class NikiToolbox extends ContinuousToolbox {
  /** Beim Scrollen durch die Blöcke: Wird eine neue Kategorie erreicht, leuchtet sie links kurz auf. */
  override setSelectedItem(neu: Blockly.ISelectableToolboxItem | null): void {
    const vorher = this.getSelectedItem();
    super.setSelectedItem(neu);
    faerbe(neu);
    if (!neu || neu === vorher) return;
    const div = (neu as unknown as { getDiv?: () => HTMLElement | null }).getDiv?.();
    if (div) {
      div.classList.remove("erreicht");
      void div.offsetWidth;
      div.classList.add("erreicht");
      window.setTimeout(() => div.classList.remove("erreicht"), 600);
    }
    // Vibration nur, wo der Browser sie anbietet (nicht auf iPad/iPhone)
    if (vorher && "vibrate" in navigator) navigator.vibrate(12);
  }

  /** Beim Scrollen wählt das Plugin die Kategorie hierüber (ohne setSelectedItem): auch dann einfärben. */
  override selectCategoryByName(name: string): void {
    super.selectCategoryByName(name);
    faerbe(this.getSelectedItem());
  }

  constructor(workspace: Blockly.WorkspaceSvg) {
    super(workspace);
    // Muss vor dem ersten Anzeigen der Blockleiste registriert sein.
    registriereEigeneAnweisungen(workspace);
    // Neue, umbenannte oder gelöschte eigene Anweisungen sollen sofort als Aufruf-Block erscheinen.
    workspace.addChangeListener((e) => {
      if (betrifftEigeneAnweisung(workspace, e)) this.refreshSelection();
    });
  }

  protected override convertToolboxItemToFlyoutItems(
    item: Blockly.IToolboxItem,
  ): Blockly.utils.toolbox.FlyoutItemInfoArray {
    // Die Überschrift der Kategorie bleibt erhalten, weil das Plugin daran die Sprungziele erkennt.
    // Sie wird unsichtbar und von NikiFlyout als Trennlinie gezeichnet.
    // "web-class" wertet Blockly aus, die Typdefinition kennt es aber nicht.
    return super.convertToolboxItemToFlyoutItems(item).map((eintrag) =>
      eintrag.kind === "LABEL" ? ({ ...eintrag, "web-class": "nikiKategorie" } as unknown as Blockly.utils.toolbox.LabelInfo) : eintrag,
    );
  }

  /** Öffnet die Blockleiste wieder, wenn sie nach dem Ziehen eines Blocks geschlossen wurde. */
  zeigeAlles(): void {
    const flyout = this.getFlyout();
    if (!flyout.isVisible()) this.setSelectedItem(this.getToolboxItems()[0] as Blockly.ISelectableToolboxItem);
  }
}

/** Ohne Wiederverwenden von Blöcken: „und“ und „oder“ sind derselbe Blocktyp und
 *  würden sich sonst gegenseitig verdrängen. Bei so wenigen Blöcken kostet das nichts. */
class NikiFlyout extends ContinuousFlyout {
  constructor(options: Blockly.Options) {
    super(options);
    this.setRecyclingEnabled(false);
  }

  /** Die Blockauswahl zoomt nicht mit der Programmfläche mit, damit sie nie über die Knöpfe wächst. */
  override getFlyoutScale(): number {
    return 1;
  }

  /** Kleines Fenster: Blockauswahl etwas schmaler (weniger Rand um die Blöcke). */
  override getWidth(): number {
    const breite = super.getWidth();
    return typeof window !== "undefined" && window.innerWidth <= 1400 ? Math.max(120, breite - 16) : breite;
  }

  /** Trenner zwischen den Kategorien (Variante B): der Name in Kategoriefarbe mittig zwischen zwei feinen Linien,
   *  davor ein Farbpunkt. Die Großbuchstaben werden nach ihrer Versalhöhe mittig ausgerichtet. */
  override show(inhalt: Blockly.utils.toolbox.FlyoutDefinition | string): void {
    super.show(inhalt);
    // echte Breite der Fläche (getWidth ist im kleinen Fenster schmaler gerechnet)
    const flaeche = (this as unknown as { svgBackground_?: SVGPathElement | null }).svgBackground_;
    const breite = flaeche?.getBBox().width || this.getWidth();
    // Fabian 04.11.: alle Überschriften gleich groß, so groß, dass das längste Wort passt (höchstens 17 px);
    // „Eigene Anweisungen“ heißt dafür „EIGENE ANW.“. Zuerst jede Überschrift ausmessen.
    const passend = new Map<string, number>();
    for (const eintrag of this.getContents()) {
      const label = eintrag.getElement();
      if (!(label instanceof Blockly.FlyoutButton) || !label.isLabel()) continue;
      const text = label.getSvgRoot().querySelector<SVGTextElement>(".blocklyFlyoutLabelText");
      if (!text || !werkzeugkasten.contents.some((k) => k.name === label.getButtonText())) continue;
      text.textContent = ueberschrift(label.getButtonText());
      text.style.letterSpacing = "0.4px";
      text.style.setProperty("font-size", "17px", "important");
      const platz = breite - 2 * label.getPosition().x - 22; // Punkt mit Abstand muss davor passen
      passend.set(label.getButtonText(), Math.min(17, (17 * platz) / (text.getBBox().width || 1)));
    }
    const gemeinsam = Math.max(8, Math.min(17, ...passend.values()));
    for (const eintrag of this.getContents()) {
      const label = eintrag.getElement();
      // Retro-DOS (Kontrast): Knöpfe ohne Bildzeichen davor (z. B. „📂 Datei laden“ → „Datei laden“)
      if (label instanceof Blockly.FlyoutButton && !label.isLabel() && document.documentElement.classList.contains("kontrast")) {
        const t = label.getSvgRoot().querySelector<SVGTextElement>(".blocklyText");
        if (t) t.textContent = (t.textContent ?? "").replace(/^[^\p{L}\p{N}]+\s*/u, "");
        continue;
      }
      if (!(label instanceof Blockly.FlyoutButton) || !label.isLabel()) continue;
      const kategorie = werkzeugkasten.contents.find((k) => k.name === label.getButtonText());
      if (!kategorie) continue;
      const root = label.getSvgRoot();
      const text = root.querySelector<SVGTextElement>(".blocklyFlyoutLabelText");
      if (!text) continue;
      text.textContent = ueberschrift(kategorie.name);
      text.setAttribute("text-anchor", "start");
      // Retro-DOS (Kontrast): ohne Namen, nur ein Strich aus Textzeichen über die ganze Breite
      if (document.documentElement.classList.contains("kontrast")) {
        const nutzbarDos = breite - 2 * label.getPosition().x;
        text.style.setProperty("font-size", "20px", "important");
        text.textContent = "=".repeat(Math.max(4, Math.floor((nutzbarDos - 20) / 10)));
        // in der DOS-Farbe der Kategorie
        const DOS: Record<string, string> = { "#f0ad4e": "#ffff55", "#5b80a5": "#55ffff", "#5ba55b": "#55ff55", "#995ba5": "#ff55ff" };
        text.style.setProperty("--dos-trenner", DOS[(kategorie.colour ?? "").toLowerCase()] ?? "#ffffff");
        text.setAttribute("x", "10");
        text.setAttribute("y", String(label.height / 2 + 6));
        text.classList.add("dos-trenner");
        continue;
      }
      text.classList.remove("dos-trenner");
      // Schriftfarbe: dunkler Ton der Kategorie im Hellen, heller Ton im Dunkelmodus (siehe style.css)
      const [hell, dunkel] = TRENNER_FARBEN[kategorie.name] ?? [mische(kategorie.colour, "#000000", 0.3), mische(kategorie.colour, "#ffffff", 0.45)];
      text.style.setProperty("--trenner-hell", hell);
      text.style.setProperty("--trenner-dunkel", dunkel);
      const x = label.getPosition().x;
      const nutzbar = breite - 2 * x; // Breite innerhalb der Blockauswahl
      // gemeinsame Größe für alle; Linien und Lage nach der echten Textbreite
      const groesse = gemeinsam;
      text.style.setProperty("font-size", `${groesse}px`, "important");
      const box = text.getBBox();
      const mitte = label.height / 2;
      const punkt = 7;
      const gruppe = punkt + 9 + box.width; // Punkt + Abstand (9) + Text
      const x0 = Math.max(10, (nutzbar - gruppe) / 2);
      text.setAttribute("x", String(x0 + punkt + 9));
      text.setAttribute("y", String(mitte + groesse * 0.36)); // Grundlinie = Mitte + halbe Versalhöhe
      const linie = (x1: number, x2: number) =>
        x2 > x1 + 2 &&
        Blockly.utils.dom.createSvgElement("line", { x1, y1: mitte, x2, y2: mitte, stroke: kategorie.colour, class: "nikiTrennlinie" }, root);
      linie(10, x0 - 7);
      linie(x0 + gruppe + 7, nutzbar - 10);
      // Punkt rund in allen Darstellungen (Fabian 02.11.)
      Blockly.utils.dom.createSvgElement("circle", { cx: x0 + 3.5, cy: mitte, r: 3.5, fill: kategorie.colour, class: "nikiPunkt" }, root);
    }
  }
}

/** Überschrift einer Kategorie in der Blockauswahl, „Eigene Anweisungen“ abgekürzt, damit alle gleich groß sein können (Fabian 04.11.) */
const ueberschrift = (name: string) => (name === "Eigene Anweisungen" ? "EIGENE ANW." : name.toUpperCase());

/** Schriftfarbe der Trenner [hell, dunkel] laut Entwurf; sonst aus der Kategoriefarbe gemischt. */
const TRENNER_FARBEN: Record<string, [string, string]> = {
  Anweisungen: ["#b86e0c", "#ffc06a"],
  Abfragen: ["#3d5f82", "#a9c4e2"],
  Verzweigungen: ["#3d5f82", "#a9c4e2"],
  Schleifen: ["#3b7d3b", "#98d898"],
};

/** Mischt zwei Farben (#rrggbb); anteil = Anteil der zweiten Farbe. */
function mische(a: string, b: string, anteil: number): string {
  const teile = (f: string) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
  const [x, y] = [teile(a), teile(b)];
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * anteil).toString(16).padStart(2, "0")).join("")}`;
}

export function registriereToolbox(): void {
  registerContinuousToolbox();
  Blockly.registry.register(Blockly.registry.Type.FLYOUTS_VERTICAL_TOOLBOX, "NikiFlyout", NikiFlyout, true);
  Blockly.registry.register(Blockly.registry.Type.TOOLBOX, "NikiToolbox", NikiToolbox, true);
}

export const toolboxPlugins = {
  flyoutsVerticalToolbox: "NikiFlyout",
  metricsManager: "ContinuousMetrics",
  toolbox: "NikiToolbox",
};

/** „immer anzeigen“: Ist es aus, schließt sich die Blockleiste nach jedem gezogenen Block. */
export function setzeImmerAnzeigen(workspace: Blockly.WorkspaceSvg, immer: boolean): void {
  const toolbox = workspace.getToolbox() as NikiToolbox;
  toolbox.getFlyout().autoClose = !immer;
  if (immer) toolbox.zeigeAlles();
}
