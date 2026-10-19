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

class NikiToolbox extends ContinuousToolbox {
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

  /** Zeichnet an jeder (unsichtbaren) Kategorie-Überschrift außer der ersten eine Linie in der Kategoriefarbe. */
  override show(inhalt: Blockly.utils.toolbox.FlyoutDefinition | string): void {
    super.show(inhalt);
    const breite = this.getWidth();
    for (const eintrag of this.getContents()) {
      const label = eintrag.getElement();
      if (!(label instanceof Blockly.FlyoutButton) || !label.isLabel()) continue;
      const kategorie = werkzeugkasten.contents.find((k) => k.name === label.getButtonText());
      if (!kategorie || kategorie === werkzeugkasten.contents[0]) continue;
      const x = label.getPosition().x;
      Blockly.utils.dom.createSvgElement(
        "line",
        { x1: 0, y1: label.height / 2, x2: Math.max(40, breite - 2 * x), y2: label.height / 2, stroke: kategorie.colour, class: "nikiTrennlinie" },
        label.getSvgRoot(),
      );
    }
  }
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
