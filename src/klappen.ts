// Knopf zum Ein- und Ausklappen an allen Bausteinen, die andere Bausteine enthalten.
import * as Blockly from "blockly";

const GROESSE = 16;
const TYP = new Blockly.icons.IconType<KlappKnopf>("niki_klappen");

/** Bausteine mit Inhalt; nur diese bekommen den Knopf. */
const MIT_INHALT = ["if", "ifelse", "schleife", "controls_repeat_ext", "procedures_defnoreturn"];

class KlappKnopf extends Blockly.icons.Icon {
  private zeichen: SVGElement | null = null;

  override getType() {
    return TYP;
  }

  override getWeight(): number {
    return -1; // vor allen anderen Symbolen, ganz links
  }

  override getSize(): Blockly.utils.Size {
    return new Blockly.utils.Size(GROESSE, GROESSE);
  }

  override initView(pointerdownListener: (e: PointerEvent) => void): void {
    if (this.svgRoot) return;
    super.initView(pointerdownListener);
    const root = this.svgRoot!;
    root.classList.add("nikiKlappKnopf");
    Blockly.utils.dom.createSvgElement("rect", { width: GROESSE, height: GROESSE, rx: 4, class: "nikiKlappFlaeche" }, root);
    this.zeichen = Blockly.utils.dom.createSvgElement("path", { class: "nikiKlappZeichen" }, root);
    this.updateCollapsed();
  }

  override isShownWhenCollapsed(): boolean {
    return true;
  }

  /** Zeigt „−“ zum Einklappen und „+“ zum Ausklappen. */
  override updateCollapsed(): void {
    const eingeklappt = this.sourceBlock.isCollapsed();
    const m = GROESSE / 2;
    this.zeichen?.setAttribute("d", eingeklappt ? `M4 ${m}H12M${m} 4V12` : `M4 ${m}H12`);
    this.setTooltip(eingeklappt ? "Ausklappen" : "Einklappen");
  }

  override onClick(): void {
    super.onClick();
    const block = this.sourceBlock as Blockly.BlockSvg;
    Blockly.Events.setGroup(true);
    block.setCollapsed(!block.isCollapsed());
    Blockly.Events.setGroup(false);
  }

  override isClickableInFlyout(): boolean {
    return false;
  }
}

export function registriereKlappKnopf(): void {
  for (const typ of MIT_INHALT) {
    const def = Blockly.Blocks[typ];
    const init = def.init;
    def.init = function (this: Blockly.Block) {
      init.call(this);
      // In der Blockauswahl wäre der Knopf nutzlos und macht sie nur breiter.
      if (!this.isInFlyout && !this.hasIcon(TYP)) this.addIcon(new KlappKnopf(this));
    };
  }
}

/** Fabian 17.12.: „Block zusammenfalten“ im Rechtsklick-Menü nur bei Bausteinen mit Inhalt (Schleifen, Verzweigungen,
 *  eigene Anweisungen); einfache Anweisungen und Abfragen haben nichts zum Zusammenfalten. Schon gefaltete lassen sich weiter aufklappen. */
export function begrenzeZusammenfalten(): void {
  const eintrag = Blockly.ContextMenuRegistry.registry.getItem("blockCollapseExpand");
  if (!eintrag || !eintrag.preconditionFn) return;
  const vorher = eintrag.preconditionFn;
  eintrag.preconditionFn = (scope, ...rest) => {
    const block = scope.block;
    if (block && !block.isCollapsed() && !MIT_INHALT.includes(block.type)) return "hidden";
    return vorher(scope, ...rest);
  };
}
