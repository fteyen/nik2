// Durchgehende Blockleiste: alle Kategorien untereinander, getrennt durch eine Linie.
import * as Blockly from "blockly";
import { ContinuousFlyout, ContinuousToolbox, registerContinuousToolbox } from "@blockly/continuous-toolbox";
import { registriereEigeneAnweisungen, werkzeugkasten } from "./blocks";

const TRENNER = "─".repeat(18);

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
    // Das Plugin ruft diese Methode ohne „this“ auf, daher wird die erste Kategorie am Namen erkannt.
    const inhalt = super.convertToolboxItemToFlyoutItems(item);
    const erste = item instanceof Blockly.ToolboxCategory && item.getName() === werkzeugkasten.contents[0].name;
    if (erste || inhalt.length === 0) return inhalt;
    // "web-class" wertet Blockly aus, die Typdefinition kennt es aber nicht.
    const trenner = { kind: "LABEL", text: TRENNER, id: undefined, "web-class": "nikiTrenner" };
    return [trenner as Blockly.utils.toolbox.LabelInfo, ...inhalt];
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
