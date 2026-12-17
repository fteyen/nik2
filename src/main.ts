// Schrift lokal mitgeliefert (kein Abruf bei Google Fonts)
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/vt323/latin-400.css"; // Pixelschrift nur für die Darstellung „Kontrast“
import * as Blockly from "blockly";
import * as konto from "./konto";
import { richteKontoEin } from "./kontoUi";
import { CHEVRON, KOPF_ZEICHEN, kopfSymbol, symbol } from "./symbole";
import { pixelSymbol, werkzeugFarbe, WERKZEUG_SYMBOL } from "./pixel";
import { langerDruck, schwung, zeigeBlase, zeigeDruckMenue } from "./druck";
import { bandKopf, beschreibung, rang } from "./lesezeichen";
import * as De from "blockly/msg/de";
import { definiereBloecke, passeBlockTexteAn, werkzeugkasten } from "./blocks";
import { Interpreter, NikiFehler, type AbfrageFeld, type Schritt } from "./interpreter";
import { begrenzeZusammenfalten, registriereKlappKnopf } from "./klappen";
import { tonKnistern, tonWegpunkt, tonWegpunkteAlle, tonWegpunkteAus } from "./toene";
import { MAX_WEGPUNKTE, type WegpunktZustand } from "./wegpunkte";
import { entsperreToene, tonErfolg, tonKetten, setzeToene, tonUngueltig, tonAnstossen, tonHallo, tonAufnehmen, tonEntfernen, tonSetzen } from "./toene";
import { KurzschriftFehler, vonKurzschrift, zuKurzschriftMitStellen } from "./kurzschrift";
import { anweisungsName, MAX_WIEDERHOLUNGEN } from "./namen";
import { ladeLevelText, zeigeLevelwahl, ladeLevelInfo, vorgegebenePfade, ladeKnobelPfade, ladeGruppen, merkeLevel, knobelGoldFehlt, type Baustein, type LevelInfo } from "./levelwahl";
import { registriereToolbox, setzeImmerAnzeigen, toolboxPlugins } from "./toolbox";
import { figurBild, FIGUREN, WeltAnsicht, faviconSvg, werkzeugBild } from "./view";
import { type Feld, GROESSE, kopiereWelt, leereWelt, linksVon, MAX_VORRAT, type NikiZustand, rechtsVon, SCHRITT, type Welt } from "./world";
import { leseWeltDatei, schreibeWeltDatei, erkenneDatei } from "./worldFile";
import { freigabe, ladeFreigaben, ordnerGesperrt } from "./freigaben";
import { dosFigur, dosWerkzeug } from "./dosPixel";
import { aktualisiereDosText, starteDosText } from "./dosText";
import { faerbeKurz, richteKurzHilfeEin } from "./kurzHilfe";
import { pruefeText, richteEingabePruefungEin } from "./eingabe";

Blockly.setLocale(De as unknown as Record<string, string>);
definiereBloecke();
passeBlockTexteAn();
registriereKlappKnopf();
begrenzeZusammenfalten();

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Knopf mit Symbol und Text; bei wenig Platz bleibt nur das Symbol (Text dann als Tooltip).
 *  immerText: wichtige Zustände wie Countdown oder Nachfrage zeigen den Text immer. */
/** Füllfarbe der Symbole auf den farbigen Knöpfen der Kopfleiste (Stil „Linie mit Farbfläche“). */
const SYMBOL_FUELLUNG: Record<string, string> = {
  neu: "#ffe09a", ordner: "#ffe09a", sichern: "#ffe09a", pause: "#ffe09a", regler: "#cfe0ff",
  start: "#bff0c9", schritt: "#bff0c9", stopp: "#ffc7bd", anfang: "#cfe0ff", zurueck: "#fff0c2", bleiben: "#d5d9e0",
  ordnerHoch: "#ffe09a", download: "#ffe09a", fuesse: "#bff0c9", flagge: "#cfe0ff",
  // Weltkugel und Stoppschild: Knopfton 30 % dunkler, damit die weißen Linien sichtbar bleiben
  globus: "color-mix(in srgb, var(--kf, var(--knopf)) 70%, #000)", schild: "color-mix(in srgb, var(--kf, var(--steuern)) 70%, #000)",
};
/** Setzt in einem .sym-Feld das gezeichnete Symbol statt des alten Zeichens. */
function setzeSymbol(sym: HTMLElement, zeichen: string): void {
  // Kopfleiste H1: einheitliche weiße Symbole auf vollen Farbknöpfen
  const name = KOPF_ZEICHEN[zeichen.trim()];
  if (!name) {
    sym.textContent = zeichen;
    return;
  }
  sym.innerHTML = kopfSymbol(name);
  sym.dataset.sym = name;
}
/** immerText: vorübergehender Zustand (Nachfrage, Rückgängig, Countdown). Dann bleibt der Knopf so breit wie vorher,
 *  damit die anderen Knöpfe der Reihe nicht verrutschen; zeigte er nur das Symbol, bleibt es beim Symbol. */
function beschrifte(knopf: HTMLButtonElement, zeichen: string, text: string, immerText = false): void {
  const alterText = knopf.querySelector<HTMLElement>(".btn-text");
  const zeigteText = !!alterText && getComputedStyle(alterText).display !== "none";
  if (immerText && !knopf.style.width) knopf.style.width = `${knopf.getBoundingClientRect().width}px`;
  if (!immerText) knopf.style.width = "";
  knopf.innerHTML = "";
  const sym = document.createElement("span");
  sym.className = "sym";
  sym.setAttribute("aria-hidden", "true");
  setzeSymbol(sym, zeichen);
  const t = document.createElement("span");
  t.className = "btn-text";
  t.textContent = text;
  knopf.append(sym, t);
  knopf.title = text;
  knopf.setAttribute("aria-label", text);
  knopf.classList.toggle("immer-text", immerText && (zeigteText || knopf.classList.contains("immer-text")));
  passeLeistenAn();
}

/** Text hat Vorrang: Nur wenn Kopfleiste oder Werkzeugzeile nicht in eine Zeile passen, werden sie kompakt
 *  (nur Symbole). Wird bei jeder Größenänderung und nach jeder Beschriftung neu geprüft. */
function passeLeistenAn(): void {
  const kopf = document.querySelector("header");
  const lz = document.getElementById("lesezeichen");
  if (kopf && lz) {
    const sichtbar = !lz.hidden && !document.body.classList.contains("max-spielfeld");
    // Bänder je 34 px, Abstand 5 px, rechts 14 px (fest, damit Übergänge der Bänder nicht mitmessen)
    const n = lz.children.length;
    const reihe = sichtbar && n ? n * 34 + (n - 1) * 5 + 14 : 0;
    const spalte = document.getElementById("weltbereich")?.getBoundingClientRect().width ?? 0;
    kopf.style.paddingRight = sichtbar ? `${Math.round(reihe + 24)}px` : "";
    // Spalte untereinander (schmale Fenster): nur so breit wie die Bänder
    const breit = spalte > window.innerWidth * 0.7 ? 0 : spalte;
    lz.style.setProperty("--lz-breite", `${Math.round(Math.max(breit, reihe + 24))}px`);
  }
  if (kopf) {
    // Stufenweise kleiner: groß mit Text, kleiner mit Text, nur Symbole, kleine Symbole.
    // Die Leiste bricht nie um; sie passt, wenn nichts über den rechten Rand hinausragt.
    // rechts liegen die Lesezeichen (Polster), das zählt scrollWidth nicht mit: die letzte Gruppe muss davor enden
    const letzte = kopf.querySelector(".figur-insel");
    const passt = () => kopf.scrollWidth <= kopf.clientWidth + 1 && (!letzte || letzte.getBoundingClientRect().right <= kopf.getBoundingClientRect().right - parseFloat(getComputedStyle(kopf).paddingRight) + 1);
    // Dazwischen: Datei- und Einstellungsknöpfe nur als Symbol, die Steuerung behält ihre Beschriftung.
    const touch = matchMedia("(pointer: coarse)").matches; // iPad: gleich nur Symbole
    const stufen = touch ? [["kompakt"], ["kompakt", "eng"], ["kompakt", "eng", "mini"]] : [[], ["eng"], ["eng", "neben-kompakt"], ["kompakt"], ["kompakt", "eng"], ["kompakt", "eng", "mini"]];
    for (const stufe of stufen) {
      kopf.classList.remove("eng", "kompakt", "neben-kompakt", "mini");
      kopf.classList.add(...stufe);
      if (passt()) break;
    }
  }
  // Werkzeugzeile immer einreihig: zu eng, dann nur Symbole
  const werkzeuge = document.querySelector<HTMLElement>(".werkzeuge");
  if (werkzeuge) {
    werkzeuge.classList.remove("kompakt", "ohne-leer", "schmal");
    const zuEng = () => werkzeuge.scrollWidth > werkzeuge.clientWidth + 1;
    if (zuEng()) werkzeuge.classList.add("kompakt");
    // dann auch den Hinweis „kein Werkzeug“ weglassen (der Name eines gewählten Werkzeugs bleibt)
    if (zuEng()) werkzeuge.classList.add("ohne-leer");
    // reicht es immer noch nicht (schmale Spalte): die Knöpfe teilen sich die Breite wie im kleinen Spielfeld
    if (zuEng()) werkzeuge.classList.add("schmal");
  }
  // Obere Spielfeldzeile: wird es eng, erst „Vorrat“, dann „Gold ≤ … Blöcke“ als Text weglassen
  const leiste = document.querySelector<HTMLElement>(".spielfeldleiste");
  if (leiste) {
    leiste.classList.remove("ohne-vorrat-text", "gold-kurz");
    const eng = () => {
      const grenze = leiste.getBoundingClientRect().right + 1;
      return [...leiste.children].some((k) => !(k as HTMLElement).hidden && k.getBoundingClientRect().right > grenze);
    };
    if (eng()) leiste.classList.add("ohne-vorrat-text");
    if (eng()) leiste.classList.add("gold-kurz");
  }

}
// auch die Spielfeld-Spalte beobachten: Beim Wechsel der Spielfeldgröße ändert sich nur sie, nicht das Fenster
{
  const beobachter = new ResizeObserver(() => {
    passeLeistenAn();
    if (typeof passeSpielfeldHoeheAn === "function") window.setTimeout(passeSpielfeldHoeheAn, 30);
  });
  beobachter.observe(document.body);
  const spalte = document.getElementById("weltbereich");
  if (spalte) beobachter.observe(spalte);
}

// Eigener, schneller Tooltip beim Darüberfahren (auf dem iPad bei langem Drücken). Der Text kommt aus title,
// das in data-tipp umgezogen wird, damit nicht zusätzlich der langsame Browser-Tooltip erscheint.
const tipp = document.createElement("div");
tipp.className = "tooltipp";
tipp.setAttribute("role", "tooltip");
document.body.append(tipp);
let tippTimer: number | undefined;
function tippZiel(e: Event): HTMLElement | null {
  const el = (e.target as Element | null)?.closest?.<HTMLElement>("[title], [data-tipp]") ?? null;
  if (el?.title) {
    el.dataset.tipp = el.title;
    el.removeAttribute("title");
  }
  if (!el?.dataset.tipp) return null;
  // Steht der Text schon sichtbar auf dem Element (z. B. „Tempo“ in den Einstellungen), kein zusätzlicher Tooltip (Fabian 02.12.)
  const sichtbar = el.innerText.replace(/\s+/g, " ").trim().toLowerCase();
  if (sichtbar && sichtbar.includes(el.dataset.tipp.trim().toLowerCase())) return null;
  return el;
}
function zeigeTipp(el: HTMLElement, text = el.dataset.tipp ?? ""): void {
  // „Name – kurzer Satz“ wird zweizeilig: Name fett, Satz darunter
  const [name, ...satz] = text.split(" – ");
  if (satz.length) {
    const kopf = document.createElement("strong");
    kopf.textContent = name;
    const zeile = document.createElement("span");
    zeile.textContent = satz.join(" – ");
    tipp.replaceChildren(kopf, zeile);
  } else tipp.textContent = name;
  // In offenen Fenstern (Levelauswahl u. a.) liegt der Tooltip im Fenster, sonst bliebe er hinter dem Fenster (Fabian 25.11.)
  const ort = el.closest("dialog[open]") ?? document.body;
  if (tipp.parentElement !== ort) ort.append(tipp);
  const r = el.getBoundingClientRect();
  const links = Math.max(8, Math.min(innerWidth - 8 - 230, r.left + r.width / 2 - 115));
  tipp.style.left = `${links}px`;
  tipp.style.setProperty("--tipp-pfeil", `${Math.max(10, Math.min(220, r.left + r.width / 2 - links))}px`);
  tipp.style.top = `${r.bottom + 6}px`;
  tipp.classList.add("sichtbar");
}
function versteckeTipp(): void {
  window.clearTimeout(tippTimer);
  tipp.classList.remove("sichtbar");
}
/** D2 (Fabian 02.12.): ausgegraute Knöpfe bleiben beim Darüberfahren still und erklären nach 0,4 s, warum sie nicht gehen. */
function grundAusgegraut(ziel: EventTarget | null): { el: HTMLElement; text: string } | null {
  const el = (ziel as Element | null)?.closest?.<HTMLElement>("button, label") ?? null;
  if (!el) return null;
  const name = (el.dataset.tipp ?? el.title ?? el.innerText).split(" – ")[0].trim() || "Dieser Knopf";
  if (el.id === "stopp" && !document.body.classList.contains("programm-laeuft")) return { el, text: "Anfang – Geht erst, wenn ein Programm läuft." };
  if (el.id === "anfang" && el.classList.contains("am-anfang")) return { el, text: "Anfang – Niki steht schon am Anfang." };
  if (el.closest(".werkzeuge.gesperrt") && !el.classList.contains("sperre") && !el.querySelector("#sperre, input[type=checkbox]"))
    return { el, text: `${name} – Das Spielfeld ist gesperrt. Zum Bearbeiten das Schloss lösen.` };
  if (!(el as HTMLButtonElement).disabled && el.getAttribute("aria-disabled") !== "true") return null;
  if (el.classList.contains("direkt-knopf")) return { el, text: `${name} – Geht nicht, solange ein Programm läuft.` };
  if (el.id === "vorrat-weniger" || el.id === "vorrat-mehr") return { el, text: "Vorrat – Das Spielfeld ist gesperrt. Zum Ändern das Schloss lösen." };
  if (el.id === "tempo-weniger") return { el, text: "Tempo – Langsamer geht es nicht." };
  if (el.id === "tempo-mehr") return { el, text: "Tempo – Schneller geht es nicht." };
  if (el.getAttribute("aria-disabled") === "true") return null; // z. B. verhüllte Levelkarten haben schon ihren eigenen Hinweis
  return { el, text: `${name} – Geht gerade nicht.` };
}
document.addEventListener("pointerover", (e) => {
  if ((e as PointerEvent).pointerType !== "mouse" || matchMedia("(pointer: coarse)").matches) return;
  window.clearTimeout(tippTimer);
  // auch bei ausgegrauten Knöpfen title zuerst in data-tipp umziehen, sonst kommt zusätzlich der gelbe Browser-Tooltip (Fabian 03.12.)
  const mitTitel = (e.target as Element | null)?.closest?.<HTMLElement>("[title]");
  if (mitTitel) { mitTitel.dataset.tipp = mitTitel.title; mitTitel.removeAttribute("title"); }
  const aus = grundAusgegraut(e.target);
  if (aus) {
    tippTimer = window.setTimeout(() => zeigeTipp(aus.el, aus.text), 400);
    return;
  }
  const el = tippZiel(e);
  if (el) tippTimer = window.setTimeout(() => zeigeTipp(el), 250);
  else versteckeTipp();
});
// Auf dem iPad keine Tooltips (sie kamen verspätet und an falscher Stelle); der lange Druck hat eigene Menüs und Blasen.
document.addEventListener("pointerdown", versteckeTipp);
document.addEventListener("pointerup", () => window.setTimeout(versteckeTipp, 1200));
document.addEventListener("scroll", versteckeTipp, true);
const svg = document.getElementById("welt") as unknown as SVGSVGElement;
const ansicht = new WeltAnsicht(svg);
const konsole = $<HTMLOListElement>("konsole");

registriereToolbox();
const workspace = Blockly.inject($("programm"), {
  toolbox: werkzeugkasten,
  plugins: toolboxPlugins,
  media: `${import.meta.env.BASE_URL}blockly-media/`, // lokal statt von static.blockly.com
  trashcan: true,
  // Vier Zoomstufen (80 %, 100 %, 125 %, 156 %), gilt auch für Zwei-Finger-Zoom auf dem iPad.
  zoom: { controls: true, wheel: false, pinch: true, startScale: 1, minScale: 0.8, maxScale: 1.5625, scaleSpeed: 1.25 },
});
// Zum Untersuchen im Entwicklungsserver.
if (import.meta.env.DEV) Object.assign(window, { nikiWorkspace: workspace, Blockly });
// Färbung der Blockleiste von Anfang an in der Farbe der ersten Kategorie
{
  const tb = workspace.getToolbox() as unknown as { getToolboxItems?: () => { getColour?: () => string }[] } | null;
  const farbe = tb?.getToolboxItems?.()[0]?.getColour?.();
  if (farbe) $("programm").style.setProperty("--kategorie-farbe", farbe);
}
// Spielfeld normal (so groß wie im Original), klein oder ausgeblendet; die Wahl bleibt im Browser gespeichert.
type Spielfeld = "max" | "normal" | "klein" | "aus";
const spielfeldWahl = document.querySelectorAll<HTMLInputElement>('input[name="spielfeld"]');
function lies(schluessel: string): string | null {
  try {
    return localStorage.getItem(schluessel);
  } catch {
    return null;
  }
}
function merke(schluessel: string, wert: string): void {
  try {
    localStorage.setItem(schluessel, wert);
  } catch {
    // ohne Speicher geht es auch
  }
}
/** „Spielfeld groß“ als Bau-Ansicht: Werkzeug-Dock oben, Steuerung links, Ausgabe rechts, Feld in der Mitte.
 *  Die vorhandenen Elemente werden dafür umgehängt und beim Verlassen wieder an ihren Platz gesetzt. */
const bauPlaetze: [Element, ParentNode, Node | null][] = [];
let bauText: { weniger: string; mehr: string } | null = null;
function haenge(el: Element | null, ziel: Element): void {
  if (!el) return;
  bauPlaetze.push([el, el.parentNode!, el.nextSibling]);
  ziel.append(el);
}
/** Großes Spielfeld (K3): Lage der Ausgabe aus der Spielfeld-Karte berechnen; ist rechts weniger als 240 px frei, bleibt sie am Rand. */
function legeAusgabe(): void {
  const bau = document.getElementById("bau");
  const ausgabe = document.getElementById("bau-ausgabe");
  const karte = bau?.querySelector(".welt-huelle");
  if (!bau || !ausgabe || !karte) return;
  // Knöpfe oben rechts: reicht der Platz neben den Werkzeugen nicht, zeigen „Gegen die Zeit“ und „Zum Anfang“ nur ihr Symbol
  bau.classList.remove("eng");
  const dock = document.getElementById("bau-dock")?.getBoundingClientRect();
  const rechts = document.getElementById("bau-rechts")?.getBoundingClientRect();
  if (dock && rechts && innerWidth > 760 && dock.right > rechts.left - 8) bau.classList.add("eng");
  if (istHochkant()) {
    bau.classList.remove("k3", "eng");
    for (const e of ["left", "top", "width", "height", "max-height", "margin-left", "justify-self"]) ausgabe.style.removeProperty(e);
    // Steuerkreuz neben der Ausgabe (Fabian 11.11.): die Ausgabe wird so schmal, dass das Kreuz daneben Platz hat
    const kreuz = document.querySelector<HTMLElement>(".kreuz");
    const k = kreuz && !kreuz.hidden && kreuz.offsetWidth ? kreuz.getBoundingClientRect() : null;
    const a = ausgabe.getBoundingClientRect();
    if (k && k.bottom > a.top && k.top < a.bottom) {
      const feld = karte.getBoundingClientRect();
      let links = feld.left;
      let rechts = feld.right;
      if (k.left + k.width / 2 > innerWidth / 2) rechts = Math.min(rechts, k.left - 12);
      else links = Math.max(links, k.right + 12);
      if (rechts - links >= 200) {
        const start = bau.getBoundingClientRect().left + parseFloat(getComputedStyle(bau).paddingLeft);
        ausgabe.style.setProperty("justify-self", "start", "important");
        ausgabe.style.setProperty("margin-left", `${Math.round(links - start)}px`, "important");
        ausgabe.style.setProperty("width", `${Math.round(rechts - links)}px`, "important");
      }
    }
    return;
  }
  const r = karte.getBoundingClientRect();
  const von = r.right + 24;
  const bis = innerWidth - 16;
  const breite = Math.min(480, bis - von);
  const k3 = breite >= 240 && innerWidth > 760;
  bau.classList.toggle("k3", k3);
  for (const e of ["left", "top", "width", "height", "max-height"]) ausgabe.style.removeProperty(e);
  if (!k3) return;
  const setze = (e: string, v: number) => ausgabe.style.setProperty(e, `${Math.round(v)}px`, "important");
  setze("left", von + (bis - von - breite) / 2);
  setze("top", r.top);
  setze("width", breite);
  setze("height", r.height);
  setze("max-height", r.height);
}
function betreteBau(): void {
  if (document.getElementById("bau")) return;
  const bau = document.createElement("div");
  bau.id = "bau";
  bau.innerHTML = `<div class="bau-dock" id="bau-dock" role="toolbar" aria-label="Werkzeuge"></div>
    <div class="bau-oben-rechts" id="bau-rechts"><button id="bau-anfang" class="bau-anfang" type="button" title="Anfang – Welt zurücksetzen" aria-label="Anfang"><span class="sym" data-sym="anfang">${kopfSymbol("anfang", 20)}</span><span class="btn-text">Anfang</span></button><button id="bau-verlassen" class="bau-verlassen" type="button" title="Verlassen – Zurück zu Blöcken und Spielfeld" aria-label="Großes Spielfeld verlassen">✕</button></div>
    <div class="bau-steuer" id="bau-steuer"></div>
    <div class="bau-feld" id="bau-feld"></div>
    <section class="bau-ausgabe" id="bau-ausgabe" aria-label="Ausgabe"><h2>Ausgabe</h2></section>`;
  document.body.append(bau);
  faerbeBau();
  const dock = $("bau-dock");
  haenge(document.querySelector(".werkzeuge"), dock);
  const trenner = document.createElement("span");
  trenner.className = "bau-trenner";
  dock.append(trenner);
  haenge(document.querySelector(".vorrat-box"), dock);
  const zurueck = document.createElement("button");
  zurueck.type = "button";
  zurueck.className = "bau-rueckgaengig";
  zurueck.title = "Rückgängig – Letzte Änderung an der Welt zurücknehmen";
  zurueck.innerHTML = `<span class="sym" aria-hidden="true" data-sym="zurueck">${kopfSymbol("zurueck", 22)}</span><span>Rückgängig</span>`;
  zurueck.addEventListener("click", macheRueckgaengig);
  dock.append(zurueck);
  bauText = { weniger: $("vorrat-weniger").textContent ?? "", mehr: $("vorrat-mehr").textContent ?? "" };
  $("vorrat-weniger").textContent = "−";
  $("vorrat-mehr").textContent = "+";
  const uhr = $("stoppuhr");
  bauPlaetze.push([uhr, uhr.parentNode!, uhr.nextSibling]);
  $("bau-rechts").prepend(uhr);
  haenge(document.querySelector("#steuerleiste"), $("bau-steuer"));
  haenge(document.querySelector(".welt-huelle"), $("bau-feld"));
  haenge(document.querySelector("#konsole"), $("bau-ausgabe"));
  // K3: Ausgabe bündig mit dem Spielfeld, höchstens 480 px breit, mittig im freien Raum rechts davon
  const beobachter = new ResizeObserver(() => legeAusgabe());
  beobachter.observe(bau);
  beobachter.observe(document.querySelector(".welt-huelle")!);
  beobachter.observe($("bau-rechts"));
  window.setTimeout(legeAusgabe, 60);
  $("bau-verlassen").addEventListener("click", () => zeigeSpielfeld("normal"));
  // Wie der Knopf in der Kopfleiste: erster Klick fragt nach (Fragezeichen), der zweite setzt zurück
  $("bau-anfang").addEventListener("click", () => {
    // Das Rennen endet erst, wenn die Nachfrage bestätigt wird (oder es nichts zu fragen gibt)
    const anfang = $("anfang");
    if (!anfang.classList.contains("rueckgaengig") && (anfang.classList.contains("nachfragen") || istAmAnfang())) beendeZeitspiel();
    anfang.click();
  });
  const spiegeleAnfang = () => {
    const k = document.getElementById("bau-anfang");
    if (!k) return;
    const fragt = $("anfang").classList.contains("nachfragen");
    const zurueck = $("anfang").classList.contains("rueckgaengig");
    k.classList.toggle("nachfragen", fragt);
    k.classList.toggle("rueckgaengig", zurueck);
    k.title = fragt ? "Wirklich zum Anfang? Noch einmal drücken" : zurueck ? "Rückgängig – Zustand vor dem Zurücksetzen" : "Anfang – Welt zurücksetzen";
    const sym = k.querySelector(".sym")!;
    sym.innerHTML = fragt ? '<span class="frage" aria-hidden="true">?</span>' : kopfSymbol(zurueck ? "zurueck" : "anfang", 20);
  };
  anfangBeobachter?.disconnect();
  anfangBeobachter = new MutationObserver(spiegeleAnfang);
  anfangBeobachter.observe($("anfang"), { attributes: true, attributeFilter: ["class"] });
}
/** Hintergrund der Bau-Ansicht mit leichtem Farbstich der gewählten Figur [hell, dunkel]. */
const BAU_FARBSTICH: [string, string][] = [["#e1e9f5", "#1d2942"], ["#e0eef1", "#1c303e"], ["#efe8ea", "#2f2834"], ["#efece9", "#2f2d34"], ["#eaeaf5", "#282b42"], ["#efeaf1", "#2f2b3e"]];
function faerbeBau(): void {
  const bau = document.getElementById("bau");
  if (!bau) return;
  const [hell, dunkel] = BAU_FARBSTICH[Number(lies("niki-figur") ?? 0)] ?? BAU_FARBSTICH[0];
  bau.style.setProperty("--bau-stich-hell", hell);
  bau.style.setProperty("--bau-stich-dunkel", dunkel);
}
document.addEventListener("niki-figur", faerbeBau);
/** G1: Einstellungen und Benutzer im Ton der Spielfigur */
function faerbeKopf(): void {
  const f = FIGUREN[Number(lies("niki-figur") ?? 0)] ?? FIGUREN[0];
  const kopf = document.querySelector<HTMLElement>("header");
  if (!kopf) return;
  kopf.style.setProperty("--fig-c0", f.c0);
  kopf.style.setProperty("--fig-c1", f.c1);
  kopf.style.setProperty("--fig-linie", f.linie);
}
faerbeKopf();
document.addEventListener("niki-figur", faerbeKopf);
let anfangBeobachter: MutationObserver | undefined;
function verlasseBau(): void {
  anfangBeobachter?.disconnect();
  const bau = document.getElementById("bau");
  if (!bau) return;
  // in umgekehrter Reihenfolge zurück, damit die Nachbarn schon wieder da sind
  for (const [el, eltern, danach] of bauPlaetze.reverse()) eltern.insertBefore(el, danach && danach.parentNode === eltern ? danach : null);
  bauPlaetze.length = 0;
  if (bauText) {
    $("vorrat-weniger").textContent = bauText.weniger;
    $("vorrat-mehr").textContent = bauText.mehr;
  }
  bau.remove();
}

/** iPad hochkant (P3, Fabian 11.11.): Spielfeld oben, Programm darunter, nur die Größen „Groß“ und „Mittel“ */
const istHochkant = () => matchMedia("(pointer: coarse) and (orientation: portrait)").matches;
let letzteArt: Spielfeld = "normal";
function zeigeSpielfeld(art: Spielfeld): void {
  if (istHochkant() && (art === "klein" || art === "aus")) art = "normal";
  letzteArt = art;
  if (art === "max") betreteBau();
  else {
    verlasseBau();
    document.dispatchEvent(new Event("niki-bau-verlassen")); // bricht ein laufendes Spiel gegen die Zeit ab
  }
  document.dispatchEvent(new Event("niki-bau"));
  document.body.classList.toggle("ohne-spielfeld", art === "aus");
  document.body.classList.toggle("max-spielfeld", art === "max"); // nur Spielfeld und Steuerung, fast Vollbild
  document.body.classList.toggle("klein-spielfeld", art === "klein"); // Werkzeuge nur mit Symbol, damit sie in eine Reihe passen
  // Auf dem iPad (Finger) 15 % kleiner, damit die Blöcke mehr Platz haben
  const faktor = matchMedia("(pointer: coarse)").matches ? 0.85 : 1;
  // Klein 340 statt 300 (Fabian 11.11.): alle Werkzeuge mit 36 px passen in eine Reihe über dem Rahmen
  const groesse = art === "max" ? maxGroesse() : Math.round((art === "klein" ? 340 : 524) * faktor);
  spielfeldBasis = art === "max" || art === "aus" ? 0 : groesse;
  document.documentElement.style.setProperty("--spielfeld", `${groesse}px`);
  window.setTimeout(passeSpielfeldHoeheAn, 30);
  for (const t of [80, 400]) window.setTimeout(passeLeisteAnRahmen, t); // Knopfreihe an den Rahmen der neuen Größe
  if (istHochkant() && art === "normal") window.setTimeout(passeHochkantAn, 0);
  window.setTimeout(() => zeigeSteuerung(), 0); // nach dem Start, wenn die Steuerung angelegt ist
  window.setTimeout(zeigeStoppuhr, 0);
  // Beim Wechsel ins große Spielfeld die Tastenbelegung in der Konsole zeigen
  if (art === "max" && spielfeldWahl[0] && !document.body.dataset.tastenGezeigt) {
    document.body.dataset.tastenGezeigt = "1";
    window.setTimeout(() => melde(TASTENHILFE, "info"), 0);
  }
  for (const feld of spielfeldWahl) feld.checked = feld.value === art;
  window.setTimeout(() => zeigeGroesseBild(), 0); // Bild im Größenknopf (V1)
  merke("niki.spielfeld", art);
  // Lesezeichen und Spielfeldzeile nach dem Größenwechsel neu ausrichten
  requestAnimationFrame(() => passeLeistenAn());
  window.setTimeout(passeLeistenAn, 350);
  Blockly.svgResize(workspace);
}
/** Spielfeld „mittel“/„klein“: nie höher, als die Spalte Platz hat (niedrige Fenster, z. B. Edge mit Leisten),
 *  damit Konsole und aufgeklappte Steuerung ohne Scrollen sichtbar bleiben. */
let spielfeldBasis = 0;
/** Konsolen-Lasche K1: auf/zu (gemerkt pro Gerät, Standard zu); die Oberkante liegt bei 2/3 der Spielfeldhöhe. */
const konsoleLasche = $<HTMLButtonElement>("konsole-lasche");
function setzeKonsole(auf: boolean, merken = true): void {
  document.body.classList.toggle("konsole-zu", !auf);
  konsoleLasche.setAttribute("aria-expanded", String(auf));
  if (merken) merke("niki.konsole", auf ? "auf" : "zu");
  if (auf) loescheLaschenMeldung();
  messeKonsole();
}
function messeKonsole(): void {
  const huelle = document.querySelector<HTMLElement>("#weltbereich > .welt-huelle");
  if (!huelle) return;
  const spalte = $("weltbereich");
  spalte.style.setProperty("--konsole-oben", `${Math.round(huelle.offsetTop + (huelle.offsetHeight * 2) / 3)}px`);
  spalte.style.setProperty("--konsole-zu-oben", `${Math.round(huelle.offsetTop + huelle.offsetHeight + 2)}px`);
  const unten = document.getElementById("steuer-unterteil");
  const innen = unten?.querySelector<HTMLElement>(".steuer-innen");
  if (unten) spalte.style.setProperty("--konsole-unten", `${Math.round(unten.offsetHeight + (unten.classList.contains("zu") || !innen ? 0 : innen.offsetHeight))}px`);
}
/** Neues Level mit Ziel in der Konsole: die Lasche blinkt kurz auf (bei „Bewegung reduzieren“ leuchtet sie nur). */
function weiseAufKonsoleHin(): void {
  konsoleLasche.classList.remove("hinweis");
  void konsoleLasche.offsetWidth;
  konsoleLasche.classList.add("hinweis");
  window.setTimeout(() => konsoleLasche.classList.remove("hinweis"), 3600);
}
konsoleLasche.addEventListener("click", () => {
  beendeAutoKonsole();
  setzeKonsole(document.body.classList.contains("konsole-zu"));
  konsoleLasche.blur();
});

// ---------- iPad: Konsole klappt von selbst auf (Fabian 25.11., K1 bis K5) ----------
// K1 Level geladen: nach 3 s auf, 10 s offen, die Lasche zeigt die Zeit als abnehmenden Balken (DOS/ruhig: Zahl).
// K2 Level geschafft: nach 3 s auf, ohne Ablauf. K3 Tipp außerhalb schließt sie (kurzes Hinunterschieben).
// K4 Tipp in die Konsole hält sie offen (Pinn auf der Lasche). K5 neue Meldung bei geschlossener Konsole: die Lasche
// färbt sich (Fehler rot, sonst grün), blinkt zweimal und bleibt gefärbt, bis man die Konsole öffnet.
function istIpad(): boolean {
  return matchMedia("(pointer: coarse)").matches;
}
function ruhigeDarstellung(): boolean {
  return document.documentElement.classList.contains("dos") || document.documentElement.classList.contains("ruhig") || matchMedia("(prefers-reduced-motion: reduce)").matches;
}
let autoKonsoleAuf = false;
let autoWarten: number | undefined;
let autoAblauf: number | undefined;
let autoZaehler: number | undefined;
const laschenText = konsoleLasche.querySelector<HTMLElement>("span:not(.lasche-punkt):not(.pf)");
function zeigeRestzeit(sek: number | null): void {
  if (laschenText) laschenText.textContent = sek === null ? "Konsole" : `Konsole ${sek}`;
}
let autoEnde: number | undefined;
/** F2: der Pfeil auf der Lasche hellt zweimal auf, wenn die Konsole von selbst auf- oder zugeht */
function pfeilBlinkt(): void {
  if (ruhigeDarstellung()) return;
  konsoleLasche.classList.remove("pfeil-blinkt");
  void konsoleLasche.offsetWidth;
  konsoleLasche.classList.add("pfeil-blinkt");
}
function beendeAutoKonsole(): void {
  window.clearTimeout(autoWarten);
  window.clearTimeout(autoAblauf);
  window.clearTimeout(autoEnde);
  window.clearInterval(autoZaehler);
  autoKonsoleAuf = false;
  konsoleLasche.classList.remove("ablauf", "gepinnt", "ankuendigen", "automatik", "ablauf-ende");
  document.body.classList.remove("konsole-auto");
  zeigeRestzeit(null);
}
/** Öffnet die Konsole nach verzoegerung ms; sekunden: so lange offen mit Ablaufbalken, null: offen bis zum nächsten Tipp */
function autoKonsole(sekunden: number | null, verzoegerung = 3000): void {
  if (!istIpad() || document.getElementById("bau")) return;
  beendeAutoKonsole();
  if (!document.body.classList.contains("konsole-zu")) return; // schon offen: nichts tun
  loescheLaschenMeldung(); // die Konsole geht ohnehin gleich auf
  // F1 (Fabian 25.11.): in den Sekunden vor dem Aufklappen blinkt die Lasche im Sekundentakt (DOS/ruhig: 3, 2, 1)
  if (ruhigeDarstellung()) {
    let vor = Math.round(verzoegerung / 1000);
    zeigeRestzeit(vor);
    autoZaehler = window.setInterval(() => zeigeRestzeit(Math.max(1, --vor)), 1000);
  } else {
    konsoleLasche.style.setProperty("--ankuendigen", String(Math.max(1, Math.round(verzoegerung / 1000))));
    konsoleLasche.classList.add("ankuendigen");
  }
  autoWarten = window.setTimeout(() => {
    window.clearInterval(autoZaehler);
    zeigeRestzeit(null);
    konsoleLasche.classList.remove("ankuendigen");
    if (!document.body.classList.contains("konsole-zu")) return;
    setzeKonsole(true, false);
    autoKonsoleAuf = true;
    document.body.classList.add("konsole-auto");
    // F3-Rand entfällt (Fabian 10.12., R2): Blinken und Pfeil reichen
    pfeilBlinkt();
    if (sekunden === null) return;
    // F4: in den letzten 3 s blinkt die Lasche einmal pro Sekunde
    if (!ruhigeDarstellung()) autoEnde = window.setTimeout(() => konsoleLasche.classList.add("ablauf-ende"), Math.max(0, sekunden - 3) * 1000);
    konsoleLasche.style.setProperty("--ablauf", `${sekunden}s`);
    void konsoleLasche.offsetWidth;
    konsoleLasche.classList.add("ablauf");
    if (ruhigeDarstellung()) {
      let rest = sekunden;
      zeigeRestzeit(rest);
      autoZaehler = window.setInterval(() => zeigeRestzeit(Math.max(0, --rest)), 1000);
    }
    autoAblauf = window.setTimeout(schliesseAutoKonsole, sekunden * 1000);
  }, verzoegerung);
}
function schliesseAutoKonsole(): void {
  if (!autoKonsoleAuf) return;
  const fertig = () => {
    document.body.classList.remove("konsole-schliesst");
    setzeKonsole(false, false);
  };
  beendeAutoKonsole();
  pfeilBlinkt();
  if (ruhigeDarstellung()) return fertig();
  document.body.classList.add("konsole-schliesst");
  window.setTimeout(fertig, 200);
}
document.addEventListener(
  "pointerdown",
  (e) => {
    const ziel = e.target as Node;
    if (autoKonsoleAuf && !konsoleLasche.contains(ziel)) {
      if (konsole.contains(ziel)) {
        // K4: festhalten
        window.clearTimeout(autoAblauf);
        window.clearInterval(autoZaehler);
        autoKonsoleAuf = false;
        document.body.classList.remove("konsole-auto");
        window.clearTimeout(autoEnde);
        konsoleLasche.classList.remove("ablauf", "automatik", "ablauf-ende");
        konsoleLasche.classList.add("gepinnt");
        zeigeRestzeit(null);
      } else schliesseAutoKonsole(); // K3
    }
  },
  true,
);
/** K5: neue Meldung, während die Konsole zu ist */
function meldeAnLasche(art: string): void {
  if (!istIpad() || !document.body.classList.contains("konsole-zu") || document.body.classList.contains("programm-laeuft")) return;
  if (art === "statistik") return;
  // Erfolg färbt grün, Fehler rot; andere Meldungen behalten die Farbe, die schon da ist
  const rot = art === "fehler" || (art !== "erfolg" && konsoleLasche.classList.contains("meldung-rot"));
  konsoleLasche.classList.remove("meldung-gruen", "meldung-rot", "meldung-blinkt");
  void konsoleLasche.offsetWidth;
  konsoleLasche.classList.add(rot ? "meldung-rot" : "meldung-gruen");
  if (!ruhigeDarstellung()) konsoleLasche.classList.add("meldung-blinkt");
}
function loescheLaschenMeldung(): void {
  konsoleLasche.classList.remove("meldung-gruen", "meldung-rot", "meldung-blinkt");
}
setzeKonsole(lies("niki.konsole") === "auf");
window.addEventListener("load", () => window.setTimeout(passeSpielfeldHoeheAn, 50));
window.setTimeout(passeSpielfeldHoeheAn, 600);
// Klappt die Steuerleiste auf oder zu, erst nach dem Übergang neu messen (Spielfeldhöhe und Konsolenkante)
document.getElementById("steuer-unterteil")?.addEventListener("transitionend", () => passeSpielfeldHoeheAn());
function passeSpielfeldHoeheAn(): void {
  const spalte = document.getElementById("weltbereich");
  const huelle = document.querySelector<HTMLElement>("#weltbereich > .welt-huelle");
  if (istHochkant()) return passeHochkantAn();
  if (!spalte || !huelle || !spielfeldBasis || window.innerWidth <= 900) return;
  const st = getComputedStyle(spalte);
  let rest = parseFloat(st.paddingTop) + parseFloat(st.paddingBottom);
  for (const k of spalte.children) {
    if (k === huelle || (k as HTMLElement).hidden) continue;
    const ks = getComputedStyle(k);
    if (ks.display === "none" || ks.position === "absolute" || ks.position === "fixed") continue;
    const h = k.id === "konsole" ? Math.max(72, parseFloat(ks.minHeight) || 0) : k.classList.contains("konsole-platz") ? parseFloat(ks.minHeight) || 0 : k.getBoundingClientRect().height;
    rest += h + parseFloat(ks.marginTop) + parseFloat(ks.marginBottom);
  }
  // höchstens bis zum unteren Fensterrand (auch wenn die Spalte selbst mitwachsen würde)
  const hoehe = Math.min(spalte.clientHeight, window.innerHeight - spalte.getBoundingClientRect().top);
  let groesse = Math.max(240, Math.min(spielfeldBasis, Math.floor(hoehe - rest)));
  const setze = (g: number) => {
    if (getComputedStyle(document.documentElement).getPropertyValue("--spielfeld").trim() !== `${g}px`) document.documentElement.style.setProperty("--spielfeld", `${g}px`);
  };
  setze(groesse);
  // bekommt die Seite trotzdem einen Scrollbalken, um so viel kleiner
  const ueber = Math.max(document.documentElement.scrollHeight - window.innerHeight, spalte.scrollHeight - spalte.clientHeight);
  if (ueber > 0 && groesse > 240) {
    groesse = Math.max(240, groesse - ueber - 2);
    setze(groesse);
  }
  window.setTimeout(messeKonsole, 0);
}
window.addEventListener("resize", () => window.setTimeout(passeSpielfeldHoeheAn, 30));
/** Hochkant: das Spielfeld so groß, dass es ganz sichtbar ist und das Programm darunter gut 40 % der Höhe behält */
function passeHochkantAn(): void {
  const spalte = document.getElementById("weltbereich");
  const huelle = document.querySelector<HTMLElement>("#weltbereich > .welt-huelle");
  if (!istHochkant() || !spalte || !huelle || document.body.classList.contains("max-spielfeld") || document.body.classList.contains("ohne-spielfeld")) return;
  const kopf = document.querySelector("header")?.getBoundingClientRect().height ?? 60;
  const drumherum = spalte.offsetHeight - huelle.offsetHeight; // Leiste, Werkzeuge, Konsole und Laschen
  const ziel = Math.floor(Math.min(innerWidth - 32, innerHeight - kopf - drumherum - innerHeight * 0.4));
  const g = Math.max(240, ziel);
  if (getComputedStyle(document.documentElement).getPropertyValue("--spielfeld").trim() !== `${g}px`) {
    document.documentElement.style.setProperty("--spielfeld", `${g}px`);
    Blockly.svgResize(workspace);
  }
  window.setTimeout(messeKonsole, 0);
}
// Drehen des iPads: Größe und Anordnung neu, hochkant wird „Klein“ oder „Aus“ zu „Mittel“
let warHochkant = istHochkant();
window.addEventListener("resize", () => {
  if (istHochkant() === warHochkant) return;
  warHochkant = istHochkant();
  window.setTimeout(() => zeigeSpielfeld(warHochkant ? letzteArt : ((lies("niki.spielfeld") as Spielfeld | null) ?? letzteArt)), 50);
});
// Erst wenn die Schriften geladen sind (VT323 in der kontrastreichen Darstellung), stimmen die Breiten der Werkzeugleiste;
// sonst bricht sie beim ersten Laden um und das Spielfeld bleibt zu schmal. Darum dann noch einmal von der vollen Größe aus.
// Das gilt auch, wenn die Schrift erst beim ersten Umschalten auf „Kontrast“ nachgeladen wird (iPad, Fabian 25.10.).
function messeSpielfeldNeu(): void {
  if (!spielfeldBasis) return;
  document.documentElement.style.setProperty("--spielfeld", `${spielfeldBasis}px`);
  window.setTimeout(passeSpielfeldHoeheAn, 30);
}
document.fonts?.ready.then(messeSpielfeldNeu);
document.fonts?.addEventListener?.("loadingdone", messeSpielfeldNeu);
/** Größe des Spielfelds im Modus „max“: so groß, wie Breite und Höhe es zulassen. */
function maxGroesse(): number {
  // hochkant: Werkzeuge oben (zwei Reihen), darunter Spielfeld, Steuerung als Reihe und mindestens 140 px Ausgabe
  if (istHochkant()) return Math.max(260, Math.min(innerWidth - 32, innerHeight - 440, 900));
  // Platz zwischen Dock oben, Steuerung links (ca. 110 px) und Ausgabe rechts (ca. 200 px)
  return Math.max(260, Math.min(innerHeight - 130, innerWidth - 420, 900)); // Ausgabe rechts ist 240 px breit
}
window.addEventListener("resize", () => {
  if (document.body.classList.contains("max-spielfeld")) document.documentElement.style.setProperty("--spielfeld", `${maxGroesse()}px`);
  window.setTimeout(legeAusgabe, 60);
});
const gemerkt = lies("niki.spielfeld");
zeigeSpielfeld(gemerkt === "klein" || gemerkt === "aus" || gemerkt === "max" ? gemerkt : "normal");
for (const feld of spielfeldWahl) feld.addEventListener("change", () => zeigeSpielfeld(feld.value as Spielfeld));
// V1 (Fabian 11.11.): die Größe steckt hinter dem Knopf ganz rechts; er zeigt das Bild der gewählten Größe und öffnet ein kleines Menü
const groesseKnopf = $<HTMLButtonElement>("groesse-knopf");
const groesseMenue = $("groesse-menue");
function zeigeGroesseBild(): void {
  const gewaehlt = [...spielfeldWahl].find((f) => f.checked);
  const bild = gewaehlt?.parentElement?.querySelector("svg");
  groesseKnopf.querySelector(".groesse-bild")!.replaceChildren(...(bild ? [bild.cloneNode(true)] : []));
  const name = gewaehlt?.parentElement?.querySelector(".groesse-name")?.textContent ?? "";
  groesseKnopf.title = `Spielfeldgröße: ${name}`;
}
function oeffneGroesseMenue(auf: boolean): void {
  groesseMenue.hidden = !auf;
  groesseKnopf.setAttribute("aria-expanded", String(auf));
}
groesseKnopf.addEventListener("click", (e) => {
  e.stopPropagation();
  oeffneGroesseMenue(groesseMenue.hidden);
});
for (const feld of spielfeldWahl)
  feld.addEventListener("change", () => {
    oeffneGroesseMenue(false);
    zeigeGroesseBild();
  });
document.addEventListener("click", (e) => {
  if (!groesseMenue.hidden && !(e.target as HTMLElement).closest(".groesse-wahl")) oeffneGroesseMenue(false);
});
document.addEventListener("keydown", (e) => e.key === "Escape" && !groesseMenue.hidden && oeffneGroesseMenue(false));
zeigeGroesseBild();

// Darstellung: hell, dunkel oder Kontrast; die Wahl bleibt im Browser gespeichert.
// Kontrast (seit 25.10.2026) ist der dunkle Modus (data-thema="dunkel") mit der DOS-Farbpalette (html.dos): gleiche Größen
// und Abstände, keine Animationen, kein Leuchten. Die frühere Text-Konsolen-Optik (html.kontrast) ist abgeschaltet,
// Sicherung im Git-Tag dos-2026-10-25.
type Thema = "hell" | "dunkel" | "kontrast";
const themaWahl = $<HTMLDivElement>("thema");
const blocklyDunkel = Blockly.Theme.defineTheme("nikiDunkel", {
  name: "nikiDunkel",
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: "#2c3750",
    toolboxBackgroundColour: "#232c40",
    toolboxForegroundColour: "#eef2fa",
    flyoutBackgroundColour: "#323f5c",
    flyoutForegroundColour: "#eef2fa",
    flyoutOpacity: 1,
    scrollbarColour: "#56658a",
    insertionMarkerColour: "#ffffff",
    cursorColour: "#d0d0d0",
  },
});
const blocklyKontrast = Blockly.Theme.defineTheme("nikiKontrast", {
  name: "nikiKontrast",
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: "#000000",
    toolboxBackgroundColour: "#000000",
    toolboxForegroundColour: "#ffffff",
    flyoutBackgroundColour: "#000000",
    flyoutForegroundColour: "#ffffff",
    flyoutOpacity: 1,
    scrollbarColour: "#aaaaaa",
    insertionMarkerColour: "#ffff55",
    cursorColour: "#ffff55",
  },
  fontStyle: { family: "VT323, ui-monospace, monospace", size: 15 },
});
const blocklyDos = Blockly.Theme.defineTheme("nikiDos", {
  name: "nikiDos",
  base: Blockly.Themes.Classic,
  componentStyles: {
    workspaceBackgroundColour: "#000033",
    toolboxBackgroundColour: "#00004a",
    toolboxForegroundColour: "#ffffff",
    flyoutBackgroundColour: "#00004a",
    flyoutForegroundColour: "#ffffff",
    flyoutOpacity: 1,
    scrollbarColour: "#aaaaaa",
    insertionMarkerColour: "#ffff55",
    cursorColour: "#ffff55",
  },
});
void blocklyKontrast; // frühere Text-Konsolen-Optik, abgeschaltet
function setzeThema(thema: Thema): void {
  const dunkel = thema !== "hell";
  const kontrast = thema === "kontrast";
  document.documentElement.dataset.thema = dunkel ? "dunkel" : "hell";
  document.documentElement.classList.remove("kontrast");
  document.documentElement.classList.toggle("dos", kontrast);
  // DOS: ohne Bewegung (wie „Bewegung reduzieren“)
  document.documentElement.classList.toggle("ruhig", kontrast || (document.getElementById("ruhig") as HTMLInputElement | null)?.checked === true);
  for (const k of themaWahl.querySelectorAll<HTMLButtonElement>("button")) k.setAttribute("aria-checked", String(k.dataset.thema === thema));
  ansicht.setzeThema(dunkel, kontrast);
  workspace.setTheme(kontrast ? blocklyDos : dunkel ? blocklyDunkel : Blockly.Themes.Classic);
  (workspace.getToolbox() as unknown as { refreshSelection?: () => void } | null)?.refreshSelection?.(); // Trenner neu (Schriftgröße)
  faerbeBloeckeKontrast();
  dosArbeitsflaeche();
  aktualisiereDosText();
  merke("niki.thema", thema);
  aktualisiereFavicon();
  if (typeof zeichneWerkzeugSymbole === "function" && document.querySelector(".werkzeuge")) window.setTimeout(zeichneWerkzeugSymbole, 0);
  // andere Schrift und Knopfbreiten: das Spielfeld von der vollen Größe aus neu einpassen
  if (typeof messeSpielfeldNeu === "function") window.setTimeout(() => document.fonts?.ready.then(messeSpielfeldNeu) ?? messeSpielfeldNeu(), 0);
}

/** Favicon und Logo zeigen die gewählte Figur im aktuellen Modus. */
function aktualisiereFavicon(): void {
  const nr = Number(lies("niki-figur") ?? 0) || 0;
  const url = `data:image/svg+xml,${encodeURIComponent(faviconSvg(nr, document.documentElement.dataset.thema === "dunkel"))}`;
  for (const link of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="apple-touch-icon"]')) link.href = url;
  const logo = document.querySelector<HTMLImageElement>("header h1.marke img");
  // Retro-DOS (Kontrast, Logo L3): Pixelbild der Figur im Doppelrahmen; das Favicon bleibt
  const dos = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 32 32" shape-rendering="crispEdges"><rect x="-16" y="-16" width="32" height="32" fill="#000"/>${dosFigur(nr)}</svg>`;
  if (logo) logo.src = document.documentElement.classList.contains("kontrast") ? `data:image/svg+xml,${encodeURIComponent(dos)}` : url;
}
for (const k of themaWahl.querySelectorAll<HTMLButtonElement>("button")) k.addEventListener("click", () => setzeThema(k.dataset.thema as Thema));
// Pfeiltasten in der Darstellungs-Auswahl wie bei einer Radiogruppe
themaWahl.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const knoepfe = [...themaWahl.querySelectorAll<HTMLButtonElement>("button")];
  const i = knoepfe.findIndex((k) => k.getAttribute("aria-checked") === "true");
  const neu = knoepfe[(i + (e.key === "ArrowRight" ? 1 : knoepfe.length - 1)) % knoepfe.length];
  setzeThema(neu.dataset.thema as Thema);
  neu.focus();
  e.preventDefault();
});
/** Kontrast (DOS-Palette): Bausteine in der DOS-Farbe ihrer Gruppe mit dunklerem Rand (CSS-Variablen je Block, siehe style.css). */
const DOS_FARBE: Record<string, [string, string]> = {
  "#f0ad4e": ["#ffff55", "#aa5500"],
  "#5b80a5": ["#55ffff", "#00aaaa"],
  "#5ba55b": ["#55ff55", "#00aa00"],
  "#5ba574": ["#55ff55", "#00aa00"],
  "#995ba5": ["#ff55ff", "#aa00aa"],
};
let faerbePlan = 0;
/** Retro-DOS: Zoom-Knöpfe und Papierkorb der Arbeitsfläche als Textkästen (per CSS nur im Kontrast sichtbar, Funktion bleibt). */
function dosArbeitsflaeche(): void {
  const ns = "http://www.w3.org/2000/svg";
  const kasten = (g: Element | null, text: string, x: number, y: number, b: number, h: number) => {
    if (!g || g.querySelector(".dos-kasten")) return;
    const k = document.createElementNS(ns, "g");
    k.setAttribute("class", "dos-kasten");
    k.innerHTML = `<rect x="${x}" y="${y}" width="${b}" height="${h}"/><text x="${x + b / 2}" y="${y + h / 2}">${text}</text>`;
    g.append(k);
  };
  kasten(document.querySelector(".blocklyZoomReset"), "Mitte", -24, 1, 56, 30);
  kasten(document.querySelector(".blocklyZoomIn"), "+", -24, 1, 56, 30);
  kasten(document.querySelector(".blocklyZoomOut"), "-", -24, 1, 56, 30);
  kasten(document.querySelector(".blocklyTrash"), "Papierkorb", -64, 18, 111, 36);
  // N5 (Fabian 02.11.): im DOS-Stil Mitte, Zoom und Papierkorb als flache Zeichnung in Hellgrau #aaaaaa (kein Filter, nur per CSS sichtbar)
  const symbol = (g: Element | null, inhalt: string) => {
    if (!g || g.querySelector(".dos-symbol")) return;
    const s = document.createElementNS(ns, "g");
    s.setAttribute("class", "dos-symbol");
    s.innerHTML = inhalt;
    g.append(s);
  };
  const kasten32 = '<rect x="4" y="4" width="24" height="24" fill="#00004a" stroke="#aaaaaa" stroke-width="2"/>';
  symbol(document.querySelector(".blocklyZoomReset"), `${kasten32}<rect x="14" y="14" width="4" height="4" fill="#aaaaaa"/><path d="M16 8v4M16 20v4M8 16h4M20 16h4" stroke="#aaaaaa" stroke-width="2"/>`);
  symbol(document.querySelector(".blocklyZoomIn"), `${kasten32}<path d="M10 16h12M16 10v12" stroke="#aaaaaa" stroke-width="2.5"/>`);
  symbol(document.querySelector(".blocklyZoomOut"), `${kasten32}<path d="M10 16h12" stroke="#aaaaaa" stroke-width="2.5"/>`);
  symbol(document.querySelector(".blocklyTrash"), '<rect x="18" y="6" width="11" height="4" fill="none" stroke="#aaaaaa" stroke-width="2"/><rect x="6" y="11" width="35" height="4" fill="#aaaaaa"/><rect x="10" y="18" width="27" height="36" fill="#00004a" stroke="#aaaaaa" stroke-width="2"/><path d="M17 23v26M23.5 23v26M30 23v26" stroke="#aaaaaa" stroke-width="2"/>');
}
function faerbeBloeckeKontrast(): void {
  if (faerbePlan) return;
  faerbePlan = requestAnimationFrame(() => {
    faerbePlan = 0;
    const an = document.documentElement.classList.contains("dos");
    const flaechen = [workspace, (workspace.getToolbox()?.getFlyout() as Blockly.IFlyout | null)?.getWorkspace()];
    for (const ws of flaechen) {
      for (const b of ws?.getAllBlocks(false) ?? []) {
        const root = (b as Blockly.BlockSvg).getSvgRoot?.();
        if (!root) continue;
        const [fuell, rand] = DOS_FARBE[b.getColour().toLowerCase()] ?? ["#ffffff", "#aaaaaa"];
        if (an) {
          root.style.setProperty("--dos", fuell);
          root.style.setProperty("--dos-rand", rand);
        } else {
          root.style.removeProperty("--dos");
          root.style.removeProperty("--dos-rand");
        }
      }
    }
  });
}
// Vorgabe beim ersten Start: mehr Kontrast im System → Kontrast, sonst hell oder dunkel wie das System
{
  const gemerkt = lies("niki.thema");
  setzeThema(gemerkt === "hell" || gemerkt === "dunkel" || gemerkt === "kontrast" ? gemerkt : matchMedia("(prefers-contrast: more)").matches ? "kontrast" : matchMedia("(prefers-color-scheme: dark)").matches ? "dunkel" : "hell");
}

// Einstellungen (Töne, Darstellung, Figur) in einem Aufklappmenü; ein Klick daneben schließt es.
const einstellungenKnopf = $<HTMLButtonElement>("einstellungen");
const einstellungenMenue = $<HTMLDivElement>("einstellungen-menue");
function zeigeEinstellungen(offen: boolean): void {
  einstellungenMenue.hidden = !offen;
  einstellungenKnopf.setAttribute("aria-expanded", String(offen));
}
/** Öffnet sich ein Menü, schließen sich alle anderen (auch auf dem iPad, wo Klicks nicht durchgereicht werden). */
function meldeMenueAuf(name: string): void {
  document.dispatchEvent(new CustomEvent("menue-auf", { detail: name }));
}
einstellungenKnopf.addEventListener("click", (e) => {
  e.stopPropagation();
  const auf = einstellungenMenue.hidden;
  if (auf) meldeMenueAuf("einstellungen");
  zeigeEinstellungen(auf);
});
document.addEventListener("menue-auf", (e) => (e as CustomEvent).detail !== "einstellungen" && zeigeEinstellungen(false));
einstellungenMenue.addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("click", () => zeigeEinstellungen(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && zeigeEinstellungen(false));

// Figurenwahl: sechs Roboter, die Wahl bleibt im Browser (gehört nicht zur Welt-Datei).
const figurDialog = $<HTMLDialogElement>("figurwahl");
function setzeFigur(nr: number): void {
  ansicht.setzeFigur(nr);
  merke("niki-figur", String(nr));
  $("figur-name").textContent = `${(FIGUREN[nr] ?? FIGUREN[0]).name}`;
  aktualisiereFavicon();
  document.dispatchEvent(new Event("niki-figur")); // Avatar im Benutzer-Knopf neu einfärben
  const name = benenneFigurWerkzeug(nr);
  zeichneWerkzeugSymbole();
  if (aktivesWerkzeug?.value === "niki") $("werkzeug-name").textContent = name;
}
/** Das Werkzeug zum Setzen der Figur trägt ihren Namen (Niki, Nova, …). */
function benenneFigurWerkzeug(nr: number): string {
  const name = (FIGUREN[nr] ?? FIGUREN[0]).name;
  const werkzeug = $("werkzeug-figur");
  werkzeug.title = name;
  werkzeug.removeAttribute("data-tipp");
  werkzeug.querySelector("input")!.setAttribute("aria-label", name);
  werkzeug.querySelector(".btn-text")!.textContent = name;
  return name;
}
$("figur").addEventListener("click", () => {
  zeigeEinstellungen(false);
  const raster = figurDialog.querySelector(".figurraster")!;
  const aktuell = Number(lies("niki-figur") ?? 0);
  raster.replaceChildren(
    ...FIGUREN.map((f, nr) => {
      const karte = document.createElement("button");
      karte.type = "button";
      karte.className = "figurkarte";
      karte.setAttribute("aria-pressed", String(nr === aktuell));
      const name = document.createElement("span");
      name.textContent = f.name;
      karte.append(figurBild(nr), name);
      karte.addEventListener("click", () => {
        setzeFigur(nr);
        figurDialog.close();
        ansicht.winken();
        melde(`${f.name} ist jetzt deine Figur.`, "begruessung");
      });
      return karte;
    }),
  );
  figurDialog.showModal();
});
figurDialog.querySelector(".schliessen")!.addEventListener("click", () => figurDialog.close());

// Info-Seite. Die E-Mail-Adresse steht nicht im Seitentext: Sie wird erst auf Klick aus Teilen
// zusammengesetzt, damit Webcrawler sie nicht einsammeln.
const infoDialog = $<HTMLDialogElement>("infoseite");
$("buildnummer").textContent = __BUILDNUMMER__;
$("info").addEventListener("click", () => {
  zeigeEinstellungen(false);
  infoDialog.showModal();
});
infoDialog.querySelector(".schliessen")!.addEventListener("click", () => infoDialog.close());
$("info-mail-zeigen").addEventListener("click", () => {
  const teile = ["ed.sb-rhe", "neyet.f"].map((t) => [...t].reverse().join(""));
  const adresse = `${teile[1]}${String.fromCharCode(64)}${teile[0]}`;
  const link = document.createElement("a");
  link.href = `mailto:${adresse}`;
  link.textContent = adresse;
  $("info-mail").replaceChildren(link);
});
figurDialog.addEventListener("click", (e) => e.target === figurDialog && figurDialog.close());
{
  const gespeichert = Number(lies("niki-figur") ?? 0);
  const nr = FIGUREN[gespeichert] ? gespeichert : 0;
  ansicht.setzeFigur(nr);
  $("figur-name").textContent = `${FIGUREN[nr].name}`;
  benenneFigurWerkzeug(nr);
  window.setTimeout(zeichneWerkzeugSymbole, 0);
}

// Werkzeuge sind Symbol-Knöpfe in einer Zeile; daneben steht der Name des gewählten Werkzeugs.
// Ein zweiter Klick auf das aktive Werkzeug (oder Escape) wählt es ab; ohne Werkzeug bewirkt ein Klick aufs Feld nichts.
const werkzeugFelder = [...document.querySelectorAll<HTMLInputElement>('input[name="werkzeug"]')];
let aktivesWerkzeug: HTMLInputElement | null = null;
/** Werkzeug-Kacheln: in Hell und Dunkel das herangezoomte Feldbild (F2, Löschen bleibt Pixelbild), im DOS-Stil das D2-Pixelbild (wechseln mit Modus und Figur). */
function zeichneWerkzeugSymbole(): void {
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const figur = Number(lies("niki-figur") ?? 0) || 0;
  for (const feld of document.querySelectorAll<HTMLInputElement>('input[name="werkzeug"]')) {
    const label = feld.closest("label")!;
    const sym = label.querySelector<HTMLElement>(".sym");
    // Retro-DOS (S1): das D2-Pixelbild, das auf dem Feld landet
    if (sym) sym.innerHTML = document.documentElement.classList.contains("kontrast")
      ? dosWerkzeug(feld.value, figur)
      : werkzeugBild(feld.value) || pixelSymbol(WERKZEUG_SYMBOL[feld.value] ?? "", dunkel, figur);
    label.style.setProperty("--wf", werkzeugFarbe(feld.value, dunkel, figur));
  }
  zeigeWerkzeugFarbe();
}
/** Farbe des gewählten Werkzeugs fürs Spielfeld (Glühen unter der Maus) */
function zeigeWerkzeugFarbe(): void {
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const figur = Number(lies("niki-figur") ?? 0) || 0;
  const wert = (document.querySelector('input[name="werkzeug"]:checked') as HTMLInputElement | null)?.value;
  svg.style.setProperty("--wf", wert ? werkzeugFarbe(wert, dunkel, figur) : dunkel ? "#8fb6ff" : "#2f6fd6");
  zeigerKachel.innerHTML = wert ? pixelSymbol(WERKZEUG_SYMBOL[wert] ?? "", dunkel, figur, 18) : "";
  zeigerKachel.style.setProperty("--wf", wert ? werkzeugFarbe(wert, dunkel, figur) : "transparent");
}
// Am Mauszeiger hängt das gewählte Werkzeug als kleine Kachel (nur mit Maus, nicht auf dem iPad)
const zeigerKachel = document.createElement("div");
zeigerKachel.className = "zeiger-werkzeug";
document.body.append(zeigerKachel);
svg.addEventListener("pointermove", (e) => {
  const an = e.pointerType === "mouse" && !!document.querySelector('input[name="werkzeug"]:checked') && !sperreFeld.checked && !!ansicht.feldBei(e.clientX, e.clientY);
  zeigerKachel.classList.toggle("sichtbar", an);
  if (an) zeigerKachel.style.transform = `translate(${e.clientX + 7}px, ${e.clientY + 9}px)`;
});
svg.addEventListener("pointerleave", () => zeigerKachel.classList.remove("sichtbar"));
let wpUnterMaus = "";
let naechstesKnistern = 0;
function wpHover(feld: [number, number] | null): void {
  const k = feld && entwurf.felder[feld[0]][feld[1]].wegpunkt ? `${feld[0]},${feld[1]}` : "";
  if (k === wpUnterMaus) return;
  if (wpUnterMaus) ansicht.wegpunktEffekt(wpUnterMaus, "hover", false);
  wpUnterMaus = k;
  svg.classList.toggle("wp-zeiger", !!k && !document.querySelector('input[name="werkzeug"]:checked'));
  if (!k) return;
  ansicht.wegpunktEffekt(k, "hover", true);
  ansicht.wegpunktEffekt(k, "zuck", true, 450);
  // Knistern höchstens alle 1 bis 3 Sekunden
  if (Date.now() >= naechstesKnistern) {
    tonKnistern(wegpunkte.aus);
    naechstesKnistern = Date.now() + 1000 + Math.random() * 2000;
  }
}
svg.addEventListener("pointermove", (e) => e.pointerType === "mouse" && wpHover(ansicht.feldBei(e.clientX, e.clientY)));
svg.addEventListener("pointerleave", () => wpHover(null));
svg.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") return;
  wpHover(ansicht.feldBei(e.clientX, e.clientY));
  window.setTimeout(() => wpHover(null), 700);
});
function zeigeWerkzeugName(): void {
  zeigeWerkzeugFarbe();
  const name = $("werkzeug-name");
  name.textContent = aktivesWerkzeug?.getAttribute("aria-label") ?? "kein Werkzeug";
  name.classList.toggle("leer", !aktivesWerkzeug);
  svg.classList.toggle("mauer-zug", ["mauer", "loeschen", "markieren", "wegpunkt"].includes(aktivesWerkzeug?.value ?? "")); // beim Ziehen nicht scrollen
  if (!aktivesWerkzeug) ansicht.zeigeVorschau(null, "", welt);
}
function waehleWerkzeugAb(): void {
  for (const f of werkzeugFelder) f.checked = false;
  aktivesWerkzeug = null;
  zeigeWerkzeugName();
}
for (const feld of werkzeugFelder) {
  feld.addEventListener("click", () => {
    if (aktivesWerkzeug === feld) return waehleWerkzeugAb();
    aktivesWerkzeug = feld;
    zeigeWerkzeugName();
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !aktivesWerkzeug || document.querySelector("dialog[open]")) return;
  waehleWerkzeugAb();
});

const toeneFeld = $<HTMLInputElement>("toene");
toeneFeld.checked = lies("niki.toene") !== "aus";
setzeToene(toeneFeld.checked);
workspace.getAudioManager().setMuted(!toeneFeld.checked); // auch die Geräusche der Blöcke
toeneFeld.addEventListener("change", () => {
  setzeToene(toeneFeld.checked);
  workspace.getAudioManager().setMuted(!toeneFeld.checked);
  merke("niki.toene", toeneFeld.checked ? "an" : "aus");
});

// „immer anzeigen“ gehört zur Blockauswahl und steht deshalb oben in der Kategorienleiste.
document.querySelector(".blocklyToolbox")?.prepend($("immer-label"));
// Kurznamen für die schmale Kategorienspalte auf dem iPad (siehe style.css, pointer: coarse)
const KURZNAMEN: Record<string, string> = { Anweisungen: "Anw.", Abfragen: "Abfr.", Verzweigungen: "Verzw.", Schleifen: "Schl.", "Eigene Anweisungen": "Eigene" };
for (const label of document.querySelectorAll<HTMLElement>(".blocklyToolboxCategoryLabel")) {
  const kurz = KURZNAMEN[label.textContent?.trim() ?? ""];
  if (kurz) label.dataset.kurz = kurz;
}
$("immer-label").title = "Blöcke immer anzeigen";

// Symbole im Stil „Linie mit Farbfläche“: alte Zeichen in Kopfleiste ersetzen, ▾ wird ein Chevron
for (const sym of document.querySelectorAll<HTMLElement>("header .sym, #steuerung .sym")) setzeSymbol(sym, sym.textContent ?? "");
{
  const uhrSym = $("stoppuhr").querySelector<HTMLElement>(".sym");
  if (uhrSym) {
    uhrSym.innerHTML = symbol("flagge");
    uhrSym.style.setProperty("--sym-fuell", "#8fb3f5");
  }
}
for (const knopf of document.querySelectorAll<HTMLButtonElement>("header button")) {
  for (const knoten of [...knopf.childNodes]) {
    if (knoten.nodeType === Node.TEXT_NODE && knoten.textContent?.includes("▾")) {
      const c = document.createElement("span");
      c.className = "chevron-feld";
      c.innerHTML = CHEVRON;
      knoten.replaceWith(c);
    }
  }
}
// L2 (Fabian 02.11.): die erste Zeile im Öffnen-Menü ist hervorgehoben und als einzige mit Symbol (Globus)
$("oeffnen-level").insertAdjacentHTML("afterbegin", `<span class="m-sym" aria-hidden="true">${symbol("globusLevel", 19)}</span>`);
// O1: Abschnitte „Auf diesem Rechner“ (Laptop) und „Online“ (Wolke) in Öffnen und Sichern
for (const kopf of document.querySelectorAll(".menue-abschnitt")) kopf.insertAdjacentHTML("afterbegin", `<span class="ma-sym" aria-hidden="true">${symbol(kopf.classList.contains("online") ? "wolke" : "rechner", 16)}</span>`);
// M5 (Fabian 03.12.): auch die Gruppen in den Einstellungen tragen ein kleines Symbol wie die Abschnitte in Öffnen und Sichern
{
  const zeichen: Record<string, string> = { Aussehen: "mond", Spielen: "gamepad", "Über Niki Neo": "info" };
  for (const g of document.querySelectorAll<HTMLElement>("#einstellungen-menue .menue-gruppe")) {
    const n = zeichen[g.textContent?.trim() ?? ""];
    if (n) g.insertAdjacentHTML("afterbegin", `<span class="ma-sym" aria-hidden="true">${symbol(n, 16)}</span>`);
  }
}
const einstellZeile = (sel: string) => document.querySelector(`#einstellungen-menue ${sel}`);
// Am Tempo-Regler steht die Zahl ganz hinten
{
  const regler = document.querySelector(".tempo-regler");
  const wert = regler?.querySelector("output");
  if (wert) regler?.append(wert);
}
// Schalter: eigene Spur und eigener Knopf (Safari zeichnet ::after an Eingabefeldern nicht)
for (const feld of document.querySelectorAll<HTMLInputElement>("input.schalter")) {
  if (feld.nextElementSibling?.classList.contains("schalter-spur")) continue;
  feld.insertAdjacentHTML("afterend", '<span class="schalter-spur" aria-hidden="true"><span class="schalter-knopf"></span></span>');
}
workspace.addChangeListener(() => faerbeBloeckeKontrast());
(workspace.getToolbox()?.getFlyout() as Blockly.IFlyout | null)?.getWorkspace()?.addChangeListener(() => faerbeBloeckeKontrast());

// Bewegung reduzieren: Vorgabe aus der Systemeinstellung, die Wahl wird gemerkt
{
  const ruhig = $<HTMLInputElement>("ruhig");
  const gemerkt = lies("niki.ruhig");
  ruhig.checked = gemerkt ? gemerkt === "an" : matchMedia("(prefers-reduced-motion: reduce)").matches;
  const setze = () => document.documentElement.classList.toggle("ruhig", ruhig.checked || document.documentElement.classList.contains("dos"));
  setze();
  ruhig.addEventListener("change", () => {
    merke("niki.ruhig", ruhig.checked ? "an" : "aus");
    setze();
  });
}
/** Weniger Animationen gewünscht? */
const ruhigeAnsicht = () => document.documentElement.classList.contains("ruhig");
// Funkenschweif S2: frei, wenn alle Knobel-Level geschafft sind; an/aus in den Einstellungen; aus bei „Bewegung reduzieren“
{
  const feld = $<HTMLInputElement>("funken");
  const zeile = $("funken-zeile");
  const pruefe = () => {
    void ladeKnobelPfade().then((pfade) => {
      const geschafft = new Set(konto.statistik().level);
      const frei = pfade.length > 0 && pfade.every((p) => geschafft.has(p));
      zeile.hidden = !frei;
      if (frei && lies("niki.funken") === null) merke("niki.funken", "an"); // beim Freischalten gleich an
      feld.checked = frei && lies("niki.funken") === "an";
      ansicht.funken.an = feld.checked && !ruhigeAnsicht();
      if (!ansicht.funken.an) ansicht.funken.leeren();
    });
  };
  feld.addEventListener("change", () => {
    merke("niki.funken", feld.checked ? "an" : "aus");
    pruefe();
  });
  document.addEventListener("niki-lesezeichen", pruefe);
  $<HTMLInputElement>("ruhig").addEventListener("change", pruefe);
  window.setTimeout(pruefe, 0);
}

// Kurzschrift-Lasche: klappt die Zeile auf und zu, gemerkt pro Gerät (Standard: eingeklappt)
{
  const zeile = $("kurzschrift");
  const lasche = $<HTMLButtonElement>("kurz-lasche");
  const kurzZeigen = $<HTMLInputElement>("kurz-zeigen");
  const setze = (offen: boolean) => {
    zeile.classList.toggle("zu", !offen);
    kurzZeigen.checked = offen;
    lasche.setAttribute("aria-expanded", String(offen));
    lasche.querySelector(".kurz-pfeil")!.textContent = offen ? "▾" : "▴";
    merke("niki.kurzschrift", offen ? "auf" : "zu");
    Blockly.svgResize(workspace);
  };
  lasche.addEventListener("click", () => {
    const offen = zeile.classList.contains("zu");
    setze(offen);
    lageLasche();
    // auf dem iPad nicht ins Feld springen, sonst kommt die Bildschirmtastatur
    if (offen && !matchMedia("(pointer: coarse)").matches) kurzFeld.focus();
    else lasche.blur();
  });
  setze(lies("niki.kurzschrift") === "auf");
  // Einstellung „Kurzschrift anzeigen“ und Tastenkürzel Alt+K schalten dasselbe wie die Lasche
  kurzZeigen.addEventListener("change", () => {
    setze(kurzZeigen.checked);
    lageLasche();
  });
  document.addEventListener("niki-kurzschrift-umschalten", () => {
    setze(zeile.classList.contains("zu"));
    lageLasche();
  });
  // links neben der Blockauswahl, über der Programmfläche
  const lageLasche = () => {
    const tb = workspace.getToolbox() as unknown as { getWidth(): number; getFlyout(): { getWidth(): number } } | null;
    const links = tb ? tb.getWidth() + tb.getFlyout().getWidth() + 8 : 8;
    zeile.style.setProperty("--lasche-links", `${links}px`);
  };
  // L2: Knopf „Groß“ neben der Lasche; die Kurzschrift wächst dann nach oben in die Programmfläche
  const gross = $<HTMLButtonElement>("kurz-gross");
  const setzeGross = (an: boolean) => {
    zeile.classList.toggle("gross", an);
    gross.setAttribute("aria-pressed", String(an));
    gross.querySelector(".kg-sym")!.textContent = an ? "⤡" : "⤢";
    merke("niki.kurzGross", an ? "an" : "aus");
    $("kurz").setAttribute("wrap", an ? "soft" : "off");
    Blockly.svgResize(workspace);
    window.setTimeout(() => markiereKurz(null), 0); // Spiegel neu umbrechen (erst nach dem Laden der Seite)
  };
  gross.addEventListener("click", () => {
    setzeGross(!zeile.classList.contains("gross"));
    if (!matchMedia("(pointer: coarse)").matches) window.setTimeout(() => kurzFeld.focus(), 0);
  });
  setzeGross(lies("niki.kurzGross") === "an");
  lageLasche();
  window.addEventListener("resize", lageLasche);
  window.setTimeout(lageLasche, 500);
  window.addEventListener("load", () => {
    Blockly.svgResize(workspace);
    lageLasche();
  });
}

// Touch: Tippen auf eine Zahl im Block öffnet eine Auswahl (1–12) und ein Feld mit Zahlentastatur statt der Buchstabentastatur.
{
  const feldNummer = Blockly.FieldNumber.prototype as unknown as { showEditor_: (e?: Event, leise?: boolean) => void };
  const original = feldNummer.showEditor_;
  feldNummer.showEditor_ = function (this: Blockly.FieldNumber, e?: Event, leise?: boolean) {
    if (!matchMedia("(pointer: coarse)").matches) {
      original.call(this, e, leise);
      if (this.getSourceBlock()?.getParent()?.type === "controls_repeat_ext") zeigePlusMinus(this);
      return;
    }
    zeigeZahlwahl(this);
  };
}
/** Q1 (Fabian 26.11.): am Rechner unter dem Zahlenfeld von „wiederhole“ ein kleines Fenster mit − Zahl + (±1);
 *  Tippen ins Feld bleibt möglich, das Fenster schließt mit dem Feld. */
function zeigePlusMinus(feld: Blockly.FieldNumber): void {
  document.querySelector(".plusminus")?.remove();
  const box = document.createElement("div");
  box.className = "plusminus";
  const zahl = document.createElement("span");
  zahl.className = "pm-zahl";
  const eingabe = () => (feld as unknown as { htmlInput_?: HTMLInputElement }).htmlInput_ ?? null;
  const wert = () => Number(eingabe()?.value || feld.getValue()) || 0;
  const zeige = () => (zahl.textContent = String(wert()));
  const knopf = (text: string, schritt: number, name: string) => {
    const k = document.createElement("button");
    k.type = "button";
    k.textContent = text;
    k.setAttribute("aria-label", name);
    k.addEventListener("pointerdown", (e) => e.preventDefault()); // das Eingabefeld behält den Fokus
    k.addEventListener("click", () => {
      const neu = Math.max(0, Math.min(999, Math.round(wert()) + schritt));
      const ein = eingabe();
      if (ein) {
        ein.value = String(neu);
        ein.dispatchEvent(new Event("input", { bubbles: true }));
      }
      feld.setValue(neu);
      zeige();
    });
    return k;
  };
  // P1 (Fabian 26.11.): nur − und +, die Zahl steht im Feld
  box.append(knopf("−", -1, "eins weniger"), knopf("+", 1, "eins mehr"));
  zeige();
  document.body.append(box);
  const r = feld.getSvgRoot()?.getBoundingClientRect();
  box.style.left = `${Math.max(8, (r?.left ?? 100) - 8)}px`;
  box.style.top = `${(r?.bottom ?? 100) + 6}px`;
  const ein = eingabe();
  ein?.addEventListener("input", zeige);
  // Esc schließt wie Enter und behält die mit − und + gewählte Zahl (Blockly würde sie sonst zurücksetzen)
  const esc = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    Blockly.WidgetDiv.hide();
    schliesse();
  };
  ein?.addEventListener("keydown", esc, true);
  const schliesse = () => {
    box.remove();
    ein?.removeEventListener("keydown", esc, true);
    document.removeEventListener("pointerdown", draussen, true);
    window.clearInterval(wache);
  };
  const draussen = (e: PointerEvent) => !box.contains(e.target as Node) && e.target !== eingabe() && schliesse();
  // schließt mit dem Eingabefeld (Enter, Escape, Tab oder Klick daneben)
  const wache = window.setInterval(() => !Blockly.WidgetDiv.isVisible() && schliesse(), 150);
  window.setTimeout(() => document.addEventListener("pointerdown", draussen, true), 0);
}
function zeigeZahlwahl(feld: Blockly.FieldNumber): void {
  document.querySelector(".zahlwahl")?.remove();
  const wahl = document.createElement("div");
  wahl.className = "zahlwahl";
  const fertig = (wert: number) => {
    if (Number.isFinite(wert) && wert >= 0) feld.setValue(Math.min(999, Math.round(wert)));
    schliesse();
  };
  for (let n = 1; n <= 12; n++) {
    const k = document.createElement("button");
    k.type = "button";
    k.textContent = String(n);
    k.addEventListener("click", () => fertig(n));
    wahl.append(k);
  }
  const zeile = document.createElement("div");
  zeile.className = "zahl-eingabe";
  const eingabe = document.createElement("input");
  eingabe.type = "text";
  eingabe.inputMode = "numeric";
  eingabe.dataset.ohnePruefung = "";
  eingabe.pattern = "[0-9]*";
  eingabe.placeholder = String(feld.getValue() ?? "");
  eingabe.setAttribute("aria-label", "Anzahl eingeben");
  const ok = document.createElement("button");
  ok.type = "button";
  ok.className = "zahl-ok";
  ok.textContent = "OK";
  ok.addEventListener("click", () => fertig(Number(eingabe.value || feld.getValue())));
  eingabe.addEventListener("keydown", (e) => e.key === "Enter" && fertig(Number(eingabe.value || feld.getValue())));
  zeile.append(eingabe, ok);
  wahl.append(zeile);
  document.body.append(wahl);
  const r = feld.getSvgRoot()?.getBoundingClientRect();
  const b = wahl.getBoundingClientRect();
  const links = Math.max(8, Math.min(innerWidth - b.width - 8, (r?.left ?? 100) - 8));
  const oben = (r?.bottom ?? 100) + 8 + b.height > innerHeight ? Math.max(8, (r?.top ?? 100) - b.height - 8) : (r?.bottom ?? 100) + 8;
  wahl.style.left = `${links}px`;
  wahl.style.top = `${oben}px`;
  const draussen = (e: PointerEvent) => !wahl.contains(e.target as Node) && schliesse();
  const taste = (e: KeyboardEvent) => e.key === "Escape" && schliesse();
  function schliesse(): void {
    wahl.remove();
    document.removeEventListener("pointerdown", draussen, true);
    document.removeEventListener("keydown", taste);
  }
  window.setTimeout(() => {
    document.addEventListener("pointerdown", draussen, true);
    document.addEventListener("keydown", taste);
  }, 0);
}

// Touch: Wischt man in der Blockspalte oder im Programm, zeigt ein Kreuz mit Pfeilen, dass sich der Inhalt bewegt.
{
  const hinweis = document.createElement("div");
  hinweis.className = "bewegen-hinweis";
  hinweis.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/></svg>';
  document.body.append(hinweis);
  let start: { x: number; y: number; id: number } | null = null;
  let aufBlock = false;
  const programmFlaeche = $("programm");
  programmFlaeche.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    // Wird ein Block gezogen, kein Hinweis (nur beim Verschieben des Inhalts)
    aufBlock = !!(e.target as Element).closest(".blocklyDraggable");
  }, true);
  window.addEventListener("pointermove", (e) => {
    if (!start || e.pointerId !== start.id || aufBlock) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10) return;
    hinweis.style.left = `${e.clientX}px`;
    hinweis.style.top = `${e.clientY - 60}px`;
    hinweis.classList.add("sichtbar");
  }, true);
  const ende = () => {
    start = null;
    hinweis.classList.remove("sichtbar");
  };
  window.addEventListener("pointerup", ende, true);
  window.addEventListener("pointercancel", ende, true);
}
// iPad: Geht beim Scrollen das Loslassen verloren, hält Blockly die alte Geste fest und nimmt keinen
// neuen Griff mehr an (auch ein aufgenommener Block hängt). Setzt der erste Finger neu auf, räumen wir sie ab.
document.addEventListener("pointerdown", (e) => {
  if (e.pointerType !== "touch" || !e.isPrimary) return;
  const flaechen = [workspace, workspace.getFlyout()?.getWorkspace() ?? workspace.getToolbox()?.getFlyout()?.getWorkspace()];
  for (const ws of flaechen) if (ws?.currentGesture_) ws.cancelCurrentGesture();
  Blockly.Touch.clearTouchIdentifier();
}, true);
Blockly.svgResize(workspace); // Breite der Kategorienspalte neu messen
// Klicks auf das Häkchen sollen die Kategorienleiste nicht erreichen (sie würde sonst die Auswahl schließen).
$("immer-label").addEventListener("pointerdown", (e) => e.stopPropagation());
Blockly.svgResize(workspace);
const immerFeld = $<HTMLInputElement>("immer");
immerFeld.addEventListener("change", () => setzeImmerAnzeigen(workspace, immerFeld.checked));

const LEERES_PROGRAMM =
  '<xml xmlns="https://developers.google.com/blockly/xml"><block type="programm" deletable="false" x="20" y="20"></block></xml>';

/** Die Welt im Ausgangszustand (wird bearbeitet und gesichert) und die Welt, in der das Programm läuft. */
let entwurf: Welt = leereWelt();
let welt: Welt = kopiereWelt(entwurf);
let lauf: Generator<Schritt, void, void> | null = null;
/** Zähler für die Statistik am Programmende. */
let schritte = 0;
let aufgesammelt = 0;
let timer: number | undefined;
let dateiname = "welt.xml";

/** Nikis aktueller Vorrat, immer sichtbar; ändert er sich, hüpft die Zahl kurz. */
function zeigeVorrat(): void {
  const neu = String(welt.niki.vorrat);
  if (vorratAnzeige.textContent === neu) return;
  vorratAnzeige.textContent = neu;
  vorratAnzeige.classList.remove("geaendert");
  void vorratAnzeige.offsetWidth;
  vorratAnzeige.classList.add("geaendert");
}

type Art = "info" | "erfolg" | "fehler" | "statistik" | "begruessung" | "tipp";
const MAX_EINTRAEGE = 40;

/** Schreibt ein Ereignis in die Konsole; der neueste Eintrag steht oben und poppt auf. */
// Kurzlebige Meldungen verschwinden nach 6 s; Fehler, Erfolge, Statistik und Ziel bleiben stehen.
const KURZLEBIG = [/ist jetzt deine Figur/, /^Angemeldet als/, /^Tasten:/, /^Zum Anfang\./];
function melde(text: string, art: Art = "info"): HTMLLIElement {
  const eintrag = document.createElement("li");
  eintrag.className = art;
  if (/\[\[|\*\*|!!|\n/.test(text)) eintrag.append(...mitEtiketten(text));
  else eintrag.textContent = text;
  konsole.prepend(eintrag);
  meldeAnLasche(art);
  while (konsole.children.length > MAX_EINTRAEGE) konsole.lastElementChild!.remove();
  if (art !== "fehler" && art !== "erfolg" && art !== "statistik" && KURZLEBIG.some((m) => m.test(text))) {
    window.setTimeout(() => {
      eintrag.classList.add("verblassen");
      window.setTimeout(() => eintrag.remove(), 600);
    }, 6000);
  }
  return eintrag;
}

/** Blocknamen in [[…]] erscheinen wie die Blöcke: kleines Etikett in Blockfarbe mit weißer Schrift.
 *  Dazu **fett** und Zeilenumbrüche (\n) für mehrzeilige Meldungen. */
function mitEtiketten(text: string): (string | Node)[] {
  if (text.includes("\n")) {
    return text.split("\n").flatMap((z, i) => {
      const zeile = document.createElement("span");
      zeile.className = i === 0 ? "zeile kopf" : "zeile";
      // B2 Gold-Checkliste: „[ ] …“ leeres Kästchen, „[v] …“ erfüllt, „[x] …“ fehlt; „~…“ kleine Zeile
      const haken = /^\[( |v|x)\] /.exec(z);
      if (haken) {
        const zustand = haken[1] === "v" ? "ja" : haken[1] === "x" ? "nein" : "offen";
        zeile.classList.add("haken", `haken-${zustand}`);
        const k = document.createElement("span");
        k.className = "kaestchen";
        k.setAttribute("aria-hidden", "true");
        const inhalt = document.createElement("span");
        inhalt.append(...mitEtiketten(z.slice(haken[0].length)));
        zeile.append(k, inhalt);
        return [zeile];
      } else if (z.startsWith("~")) {
        zeile.classList.add("klein");
        z = z.slice(1);
      }
      zeile.append(...mitEtiketten(z));
      return [zeile];
    });
  }
  if (text.includes("!!")) {
    return text.split(/!!(.+?)!!/).flatMap((t, i) => {
      if (i % 2 === 0) return t ? mitEtiketten(t) : [];
      const r = document.createElement("span");
      r.className = "rot";
      r.append(...mitEtiketten(t));
      return [r];
    });
  }
  if (text.includes("**")) {
    return text.split(/\*\*(.+?)\*\*/).flatMap((t, i) => {
      if (i % 2 === 0) return t ? mitEtiketten(t) : [];
      const b = document.createElement("strong");
      b.append(...mitEtiketten(t));
      return [b];
    });
  }
  return text.split(/\[\[(.+?)\]\]/).map((t, i) => {
    if (i % 2 === 0) return t;
    const s = document.createElement("span");
    const n = t.toLowerCase();
    const art = /schleife|wiederhol/.test(n) ? "schleife" : /eigene/.test(n) ? "eigene" : /abfrage|verzweig|wenn|frei|belegt|vorrat\?|ziel|^und$|^oder$/.test(n) ? "abfrage" : "anweisung";
    s.className = `etikett etikett-${art}`;
    s.textContent = t;
    return s;
  });
}
function leereKonsole(): void {
  konsole.replaceChildren();
}

/** animiert: Niki fährt und dreht sich weich, passend zum eingestellten Tempo. */
const vorratAnzeige = $<HTMLSpanElement>("vorrat-anzeige");

function zeichne(animiert = false): void {
  ansicht.zeichne(welt, animiert ? Math.min(300, pause() * 0.8) : 0);
  zeigeVorrat();
  window.setTimeout(zeigeAnfangZustand, 0);
}

/** Eigene Anweisungen kommen nicht mehr automatisch mit; man lädt sie über „Meine Anweisungen“ oder eine Datei. */
function ladeProgramm(xml: string, mitBibliothek = false): void {
  // Geladene Blöcke zählen nicht als „gesetzt“ in der Statistik (Ereignisgruppe niki-laden).
  Blockly.Events.setGroup("niki-laden");
  // erst prüfen, dann leeren: Geht das Laden schief, kommt das alte Programm zurück
  const alt = Blockly.Xml.workspaceToDom(workspace);
  try {
    const neu = Blockly.utils.xml.textToDom(xml);
    workspace.clear();
    Blockly.Xml.domToWorkspace(neu, workspace);
  } catch {
    workspace.clear();
    Blockly.Xml.domToWorkspace(alt, workspace);
    Blockly.Events.setGroup(false);
    melde("Diese Blöcke konnten nicht geladen werden, das Programm bleibt, wie es war.", "fehler");
    return;
  }
  if (mitBibliothek) fuegeAnweisungenEin(Object.values(gemerkteAnweisungen()), false);
  Blockly.Events.setGroup(false);
  kurzGeaendert = false;
  zeigeKurzschrift();
}

/** Nach An- oder Abmelden: Die eigenen Anweisungen im Arbeitsbereich bleiben, wie sie sind (sie werden nicht mehr mitgeführt). */
function tauscheAnweisungen(): void {
  zeigeKurzschrift();
  konto.zieheLevelUm();
  if (typeof zeigeLesezeichen === "function") window.setTimeout(() => zeigeLesezeichen(), 0);
}

// Eigene Anweisungen werden über „Meine Anweisungen“ (online bzw. auf diesem Gerät) oder als Datei gespeichert und geladen.
function gemerkteAnweisungen(): Record<string, string> {
  return konto.anweisungen();
}
function definitionen(): Blockly.BlockSvg[] {
  return workspace.getTopBlocks(true).filter((b) => b.type === "procedures_defnoreturn");
}
// Eingabeprüfung am Block: neue Namen eigener Anweisungen nur Buchstaben, höchstens 15 (wie in der Kurzschrift);
// „wiederhole n mal“ höchstens 99. Vorhandene Namen bleiben, bis man sie ändert.
workspace.addChangeListener((e) => {
  if (e.type !== Blockly.Events.BLOCK_CREATE) return;
  for (const id of (e as Blockly.Events.BlockCreate).ids ?? []) {
    const b = workspace.getBlockById(id);
    if (b?.type === "procedures_defnoreturn") {
      const feld = b.getField("NAME");
      const alt = feld?.getValidator();
      if (feld && alt && !(alt as { niki?: boolean }).niki) {
        const pruefe = function (this: Blockly.Field, text: string) {
          return alt.call(this, anweisungsName(text) || text);
        } as Blockly.FieldValidator & { niki?: boolean };
        pruefe.niki = true;
        feld.setValidator(pruefe);
      }
    }
    if (b?.type === "math_number" && b.getParent()?.type === "controls_repeat_ext") {
      const feld = b.getField("NUM");
      if (feld && !feld.getValidator()) feld.setValidator((t: string) => String(Math.min(MAX_WIEDERHOLUNGEN, Math.max(0, Math.round(Number(t) || 0)))));
    }
  }
});
/** Fügt Definitionen (Block-XML) ein; ersetzen: gleichnamige vorhandene Anweisungen werden ersetzt, sonst übersprungen. */
function fuegeAnweisungenEin(xmls: string[], ersetzen: boolean): Blockly.BlockSvg[] {
  const eingefuegt: Blockly.BlockSvg[] = [];
  // Unter das Programm, links bündig, damit die Anweisungen gleich zu sehen sind.
  const programm = workspace.getTopBlocks(false).find((b) => b.type === "programm");
  const links = programm?.getRelativeToSurfaceXY().x ?? 20;
  const unterkante = () => Math.max(20, ...workspace.getTopBlocks(false).map((b) => b.getRelativeToSurfaceXY().y + b.getHeightWidth().height + 30));
  for (const xml of xmls) {
    let dom: Element;
    try {
      dom = Blockly.utils.xml.textToDom(xml);
    } catch {
      continue;
    }
    const name = dom.querySelector('field[name="NAME"]')?.textContent ?? "";
    const vorhanden = definitionen().find((b) => b.getFieldValue("NAME") === name);
    if (vorhanden && !ersetzen) continue;
    const alteLage = vorhanden?.getRelativeToSurfaceXY();
    vorhanden?.dispose(false);
    const y = alteLage?.y ?? unterkante();
    const block = Blockly.Xml.domToBlock(dom, workspace) as Blockly.BlockSvg;
    block.moveTo(new Blockly.utils.Coordinate(alteLage?.x ?? links, y));
    eingefuegt.push(block);
  }
  return eingefuegt;
}
workspace.addChangeListener((e) => {
  if (e.isUiEvent) return;
  if (e.group !== "niki-laden") {
    unberuehrt = false;
    merkeZuletzt();
  }
  // Statistik: selbst gesetzte Blöcke (nicht beim Laden)
  if (e.type === Blockly.Events.BLOCK_CREATE && e.group !== "niki-laden") konto.zaehle("bloecke", (e as Blockly.Events.BlockCreate).ids?.length ?? 1);
});
workspace.registerButtonCallback("ANWEISUNGEN_SICHERN", () => sichereAnweisungen());
workspace.registerButtonCallback("ANWEISUNGEN_MEINE", () => document.dispatchEvent(new Event("niki-meine-anweisungen")));
function anweisungenXml(): string {
  return `<xml xmlns="https://developers.google.com/blockly/xml">${definitionen().map((b) => Blockly.Xml.domToText(Blockly.Xml.blockToDom(b, true))).join("")}</xml>`;
}
/** Gespeicherte Anweisungen in den Arbeitsbereich laden: gleichnamige werden ersetzt. */
function ladeAnweisungen(xml: string, name: string): void {
  let defs: Element[] = [];
  try {
    defs = [...Blockly.utils.xml.textToDom(xml).children].filter((k) => k.tagName === "block" && k.getAttribute("type") === "procedures_defnoreturn");
  } catch {
    return void melde(`„${name}“ kann nicht gelesen werden.`, "fehler");
  }
  Blockly.Events.setGroup("niki-laden");
  const neu = fuegeAnweisungenEin(defs.map((d) => new XMLSerializer().serializeToString(d)), true);
  Blockly.Events.setGroup(false);
  if (neu.length) {
    workspace.scrollBoundsIntoView(neu[0].getBoundingRectangle());
    neu[0].select();
    zeigeKurzschrift();
  }
  melde(neu.length ? `${neu.length === 1 ? "1 eigene Anweisung" : `${neu.length} eigene Anweisungen`} aus „${name}“ geladen.` : `In „${name}“ ist keine eigene Anweisung.`, neu.length ? "erfolg" : "fehler");
}
/** Alle eigenen Anweisungen als Datei herunterladen (aus der Blockauswahl und aus „Sichern“). */
function sichereAnweisungen(): void {
  const defs = definitionen();
  if (!defs.length) return void melde("Es gibt noch keine eigene Anweisung zum Sichern.", "fehler");
  const xml = `<xml xmlns="https://developers.google.com/blockly/xml">${defs.map((b) => Blockly.Xml.domToText(Blockly.Xml.blockToDom(b, true))).join("")}</xml>`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([xml], { type: "text/xml" }));
  a.download = "eigene-anweisungen.xml";
  a.click();
  URL.revokeObjectURL(a.href);
  melde(`${defs.length === 1 ? "1 eigene Anweisung" : `${defs.length} eigene Anweisungen`} als Datei gesichert.`, "erfolg");
}
const anweisungenDatei = document.createElement("input");
anweisungenDatei.type = "file";
anweisungenDatei.accept = ".xml,text/xml";
anweisungenDatei.addEventListener("change", async () => {
  const datei = anweisungenDatei.files?.[0];
  anweisungenDatei.value = "";
  if (!datei) return;
  // Auch eine Welt-Datei geht: dann zählt nur ihr Programmteil.
  const text = await datei.text();
  const art = erkenneDatei(text);
  if (art.art === "unbekannt") return melde(`„${datei.name}“ ist keine Datei mit eigenen Anweisungen. ${art.grund}`, "fehler");
  if (!art.anzahlAnweisungen)
    return melde(`„${datei.name}“ ist ${art.art === "welt" ? "eine Welt" : "ein Programm"} ohne eigene Anweisungen. Zum Öffnen einer Welt: Öffnen → „Vom Rechner öffnen …“.`, "fehler");
  const ende = text.lastIndexOf("</xml>");
  try {
    const dom = Blockly.utils.xml.textToDom(ende >= 0 ? text.slice(0, ende + 6) : text);
    const defs = [...dom.children].filter((k) => k.tagName === "block" && k.getAttribute("type") === "procedures_defnoreturn");
    Blockly.Events.setGroup("niki-laden");
    const neu = fuegeAnweisungenEin(defs.map((d) => new XMLSerializer().serializeToString(d)), true);
    Blockly.Events.setGroup(false);
    const n = neu.length;
    if (n) {
      // Geladene Anweisungen ins Bild holen und kurz auswählen; die Kurzschrift zeigt sie auch.
      workspace.scrollBoundsIntoView(neu[0].getBoundingRectangle());
      neu[0].select();
      zeigeKurzschrift();
    }
    melde(n ? `${n === 1 ? "1 eigene Anweisung" : `${n} eigene Anweisungen`} aus „${datei.name}“ geladen.` : `In „${datei.name}“ ist keine eigene Anweisung.`, n ? "erfolg" : "fehler");
  } catch {
    melde(`„${datei.name}“ kann nicht gelesen werden.`, "fehler");
  }
});
workspace.registerButtonCallback("ANWEISUNGEN_LADEN", () => anweisungenDatei.click());

function programmXml(): string {
  return Blockly.Xml.domToPrettyText(Blockly.Xml.workspaceToDom(workspace));
}

function stoppe(): void {
  window.clearTimeout(timer);
  timer = undefined;
  lauf = null;
  workspace.highlightBlock(null);
  markiereKurz(null);
  if (typeof zeigeLaufzustand === "function") zeigeLaufzustand();
}

/** Entfernt Warnungen von früheren Fehlern an den Blöcken. */
function loescheWarnungen(): void {
  for (const b of workspace.getAllBlocks(false)) if (b.getIcon(Blockly.icons.IconType.WARNING)) b.setWarningText(null);
}

// Nach einem Unfall wird das Level nach 5 Sekunden von selbst zurückgesetzt. Solange ist „Zum Anfang“
// orange, pulsiert und zählt herunter (ohne Ton).
const anfangKnopf = $<HTMLButtonElement>("anfang");
let ruecksetzTimer: number | undefined;
const bleibenKnopf = $<HTMLButtonElement>("bleiben");
function beendeRuecksetzCountdown(): void {
  window.setTimeout(zeigeAnfangZustand, 0);
  window.clearInterval(ruecksetzTimer);
  ruecksetzTimer = undefined;
  bleibenKnopf.hidden = true;
  anfangKnopf.classList.remove("countdown");
  beschrifte(anfangKnopf, "⏮", "Anfang");
}
function starteRuecksetzCountdown(sekunden = 5, konsoleBehalten = false): void {
  beendeZurueck();
  beendeRuecksetzCountdown();
  let rest = sekunden;
  anfangKnopf.classList.add("countdown");
  // „Hier bleiben“ wird nicht mehr gezeigt (Fabian 02.12.); wer ins Programm, die Kurzschrift oder das Spielfeld tippt, bricht den Countdown ab
  bleibenKnopf.hidden = true;
  beschrifte(anfangKnopf, "⏮", `Anfang (${rest})`, true);
  ruecksetzTimer = window.setInterval(() => {
    rest--;
    if (rest > 0) beschrifte(anfangKnopf, "⏮", `Anfang (${rest})`, true);
    else zumAnfang(0, konsoleBehalten);
  }, 1000);
}

// „Hier bleiben“ bricht das automatische Zurücksetzen ab; Niki und die Welt bleiben, wie sie sind.
for (const ort of ["programm", "kurzschrift", "welt"]) {
  document.getElementById(ort)?.addEventListener("pointerdown", () => {
    if (ruecksetzTimer !== undefined) beendeRuecksetzCountdown();
  }, true);
}
bleibenKnopf.addEventListener("click", () => {
  beendeRuecksetzCountdown();
});

/** dauer: Niki bewegt sich in so vielen ms an den Start (0 = sofort). */
/** konsoleBehalten: Meldungen stehen lassen (nach dem Rennen gegen die Zeit bleibt das Ergebnis sichtbar). */
function zumAnfang(dauer = 0, konsoleBehalten = false): void {
  geloestGemeldet = false;
  angestossen = false;
  window.clearTimeout(gewinnTimer);
  beendeRuecksetzCountdown();
  if (typeof beendeZurueck === "function") beendeZurueck();
  stoppe();
  welt = kopiereWelt(entwurf);
  ansicht.heile();
  ansicht.loescheSpur();
  loescheWarnungen();
  if (!konsoleBehalten) leereKonsole();
  if (typeof wegpunkte !== "undefined") setzeWegpunkteZurueck();
  if (typeof befahren !== "undefined") befahren.clear();
  // Beginnt Niki auf dem Ziel, ist es zunächst rot; grün erst nach dem Wegfahren und Wiederkommen
  ansicht.zielAktiv = !welt.felder[welt.niki.x][welt.niki.y].ziel;
  ansicht.zeichne(welt, dauer);
  zeigeVorrat();
  window.setTimeout(zeigeAnfangZustand, 0);
}

// ---------- Wegpunkte: rot am Anfang, grün beim Betreten, alle grün = Aufleuchten; aus nach Mauerstoß oder Stopp ----------
// var: zumAnfang läuft beim Start schon vor dieser Zeile
// eslint-disable-next-line no-var
var wegpunkte: WegpunktZustand = { gruen: new Set(), aus: false, alle: false };
const wegpunktFelder = (w: Welt = welt) => w.felder.flatMap((sp, x) => sp.map((f, y) => (f.wegpunkt ? `${x},${y}` : ""))).filter(Boolean);
function setzeWegpunkteZurueck(): void {
  wegpunkte = { gruen: new Set(), aus: false, alle: false };
  ansicht.setzeWegpunkte(wegpunkte);
}
/** Nach jeder Bewegung: Steht Niki auf einem roten Wegpunkt, wird er grün. */
function pruefeWegpunkt(): void {
  // hat Niki das Startfeld verlassen, zählt das Ziel wieder (siehe zumAnfang)
  if (!ansicht.zielAktiv && (welt.niki.x !== welt.start.x || welt.niki.y !== welt.start.y)) ansicht.zielAktiv = true;
  befahren.add(`${welt.niki.x},${welt.niki.y}`);
  if (wegpunkte.aus) return;
  const k = `${welt.niki.x},${welt.niki.y}`;
  if (!welt.felder[welt.niki.x][welt.niki.y].wegpunkt || wegpunkte.gruen.has(k)) return;
  wegpunkte.gruen.add(k);
  const alle = wegpunktFelder().every((f) => wegpunkte.gruen.has(f));
  wegpunkte = { ...wegpunkte, alle, neu: k };
  if (alle) tonWegpunkteAlle();
  else tonWegpunkt();
  ansicht.setzeWegpunkte(wegpunkte);
}
/** Alle Wegpunkte erlöschen (Mauerstoß oder Stopp), bis zum Zurücksetzen */
function wegpunkteAus(stoss: boolean): void {
  if (wegpunkte.aus || !wegpunktFelder().length) return;
  wegpunkte = { ...wegpunkte, aus: true, alle: false, ausNeu: true, neu: undefined };
  tonWegpunkteAus(stoss);
  ansicht.setzeWegpunkte(wegpunkte);
}
const fehlendeWegpunkte = () => wegpunktFelder().filter((f) => !wegpunkte.gruen.has(f) || wegpunkte.aus).length;
/** Ein Level gilt als bearbeitet, sobald darin einmal ein Programm gestartet wurde (für die Urkunde). */
function merkeBearbeitet(): void {
  const level = lzLevel();
  if (level && !konto.lesezeichen(level).b) konto.setzeLesezeichen(level, { b: true });
}

/** Visier: zeigt, welches Feld eine Abfrage ansieht (vorne, links, rechts oder Nikis Feld), etwa so lange wie ein Schritt. */
function zeigeVisier(art: AbfrageFeld): void {
  const n = welt.niki;
  const vorn = n.richtung;
  const blick = art === "l" ? linksVon(vorn) : art === "r" ? rechtsVon(vorn) : vorn;
  const [ux, uy] = SCHRITT[blick];
  const [fx, fy] = art === "h" ? [n.x, n.y] : [n.x + ux, n.y + uy];
  ansicht.visier(fx, fy, ux, uy, Math.min(1300, pause()));
}

/** Führt einen Schritt aus; gibt false zurück, wenn das Programm beendet ist. */
function einSchritt(): boolean {
  try {
    if (!lauf) {
      loescheWarnungen();
      const ip = new Interpreter(programmXml(), welt);
      // Visier bei Feld-Abfragen: abgeschaltet (Fabian 23.10.); zum Einschalten: ip.beiAbfrage = zeigeVisier;
      void zeigeVisier;
      lauf = ip.lauf();
      laufNummer++;
      schritte = 0;
      aufgesammelt = 0;
      sperreDirekt();
      merkeBearbeitet();
    }
    const vorher: [number, number] = [welt.niki.x, welt.niki.y];
    const r = lauf.next();
    if (welt.niki.x !== vorher[0] || welt.niki.y !== vorher[1]) ansicht.spurSchritt(vorher, [welt.niki.x, welt.niki.y], Math.min(300, pause() * 0.8));
    zeichne(true);
    pruefeWegpunkt();
    if (r.done) {
      stoppe();
      if (!meldeEnde()) meldeStatistik();
      return false;
    }
    workspace.highlightBlock(r.value);
    markiereKurz(r.value);
    meldeSchritt(workspace.getBlockById(r.value)?.type);
    return true;
  } catch (e) {
    stoppe();
    zeichne();
    // Den verursachenden Block und seinen Kurzbefehl mit einer Warnung kenntlich machen
    if (e instanceof NikiFehler && e.blockId) {
      workspace.getBlockById(e.blockId)?.setWarningText(`⚠ ${e.message}`);
      workspace.highlightBlock(e.blockId);
      markiereKurz(e.blockId, true);
    }
    if (e instanceof NikiFehler && e.anstoss) {
      merkeAnprall();
      ansicht.anstossen();
      ansicht.beschaedige(welt, e.mauer);
      ansicht.beben();
      tonAnstossen();
      // Wegpunkte bleiben nach einem Anprall aktiv (zurück nur mit „Zum Anfang“)
      starteRuecksetzCountdown();
    }
    melde(e instanceof NikiFehler ? e.message : `Fehler: ${(e as Error).message}`, "fehler");
    meldeStatistik();
    return false;
  }
}

// Direkte Steuerung: fünf Knöpfe führen eine Anweisung sofort aus, ohne das Programm zu ändern.
// Am Rechner als Leiste unter dem Spielfeld, auf Touch-Geräten als verschiebbares Steuerkreuz auf dem Spielfeld.
const DIREKT: { typ: string; name: string; tipp: string }[] = [
  { typ: "vorwaerts", name: "vor", tipp: "gehe vor (Taste W)" },
  { typ: "drehelinks", name: "links", tipp: "drehe links (Taste A)" },
  { typ: "dreherechts", name: "rechts", tipp: "drehe rechts (Taste D)" },
  { typ: "nimmauf", name: "nimm auf", tipp: "nimm auf (Taste E oder Leertaste)" },
  { typ: "legeab", name: "lege ab", tipp: "lege ab (Taste Q)" },
];
function direktSymbol(typ: string): string {
  const s = 'fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"';
  const abbiegen = `<path d="M5 9V1A6 6 0 0 0 -1 -5H-8M-4 -9L-8 -5L-4 -1" ${s}/>`;
  let zahnrad = "";
  const st = (Math.PI * 2) / 8;
  for (let i = 0; i < 8; i++) {
    const punkte: [number, number][] = [[i * st, 5.4], [i * st + st * 0.15, 6.8], [i * st + st * 0.5, 6.8], [i * st + st * 0.65, 5.4]];
    punkte.forEach(([w, r], j) => (zahnrad += `${i || j ? "L" : "M"}${(Math.cos(w) * r).toFixed(1)} ${(Math.sin(w) * r).toFixed(1)}`));
  }
  const rad = `<path d="${zahnrad}Z" transform="translate(0 4.5)" fill="currentColor"/><circle cy="4.5" r="2.2" class="rad-nabe"/>`;
  const inneres: Record<string, string> = {
    vorwaerts: `<path d="M0 9V-8M-6.5 -1.5L0 -8L6.5 -1.5" ${s}/>`,
    drehelinks: abbiegen,
    dreherechts: `<g transform="scale(-1 1)">${abbiegen}</g>`,
    nimmauf: `${rad}<path d="M0 -3V-11M-3.5 -7.5L0 -11L3.5 -7.5" ${s} stroke-width="2.3"/>`,
    legeab: `${rad}<path d="M0 -11.5V-3.5M-3.5 -7L0 -3.5L3.5 -7" ${s} stroke-width="2.3"/>`,
  };
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true">${inneres[typ]}</svg>`;
}
const steuerleiste = $<HTMLDivElement>("steuerleiste");
const steuerkreuz = $<HTMLDivElement>("steuerkreuz");
// Am Fenster statt im Spielfeld-Bereich: position fixed bezieht sich so immer auf das sichtbare Bild,
// auch im großen Spielfeld, wo der Spielfeld-Bereich umgehängt wird.
document.body.append(steuerkreuz);
for (const ziel of [steuerleiste, steuerkreuz]) {
  for (const { typ, name, tipp: hinweis } of DIREKT) {
    const knopf = document.createElement("button");
    knopf.type = "button";
    knopf.className = `direkt-knopf d-${typ}`;
    knopf.title = hinweis;
    knopf.setAttribute("aria-label", hinweis.replace(/ \(.*/, ""));
    knopf.innerHTML = direktSymbol(typ) + (ziel === steuerleiste ? `<span>${name}</span>` : "");
    knopf.addEventListener("click", () => direkt(typ));
    ziel.append(knopf);
  }
}
const griff = document.createElement("span");
griff.className = "griff";
griff.title = "Steuerkreuz verschieben";
steuerkreuz.append(griff);

/** Eine Anweisung sofort ausführen, mit denselben Animationen, Tönen und Meldungen wie im Programm. */
// Zeitspiel: Nach einem Anprall kommt die nächste Bewegung 0,5 s später (Strafe).
let strafe = false;
let strafeTimer: number | undefined;
/** Fährt Niki mit der Steuerung, pulsieren die Wegpunkte ruhiger (body.niki-faehrt, bis 1,5 s nach der letzten Bewegung). */
let faehrtTimer: number | undefined;
function merkeFahrt(): void {
  document.body.classList.add("niki-faehrt");
  window.clearTimeout(faehrtTimer);
  faehrtTimer = window.setTimeout(() => document.body.classList.remove("niki-faehrt"), 1500);
}
function direkt(typ: string): void {
  if (timer !== undefined || lauf) return; // während ein Programm läuft oder pausiert, gesperrt
  merkeFahrt();
  if (zeitspiel?.phase === "countdown") return; // erst nach dem Countdown
  if (strafeTimer !== undefined) return; // eine verzögerte Bewegung wartet schon
  if (strafe && zeitspiel?.phase === "laeuft") {
    strafe = false;
    strafeTimer = window.setTimeout(() => {
      strafeTimer = undefined;
      direkt(typ);
    }, 500);
    return;
  }
  strafe = false;
  beendeRuecksetzCountdown();
  const imSpiel = zeitspiel?.phase === "laeuft";
  try {
    const vorher: [number, number] = [welt.niki.x, welt.niki.y];
    const xml = `<xml><block type="programm"><next><block type="${typ}"></block></next></block></xml>`;
    for (const _ of new Interpreter(xml, welt).lauf());
    if (welt.niki.x !== vorher[0] || welt.niki.y !== vorher[1]) ansicht.spurSchritt(vorher, [welt.niki.x, welt.niki.y], Math.min(300, pause() * 0.8));
    ansicht.heile(); // nach einem Anprall: Schäden verschwinden mit der nächsten Bewegung
    zeichne(true);
    pruefeWegpunkt();
    // Im Spiel gegen die Zeit klackern die Ketten bei jedem Schritt und jeder Drehung
    if (zeitspiel?.phase === "laeuft" && typ !== "nimmauf" && typ !== "legeab") tonKetten(Math.min(300, pause() * 0.8) / 1000, typ !== "vorwaerts");
    meldeSchritt(typ);
    // direkt gesteuert: keine Rückmeldung zu den Bausteinen; „Geschafft“ nur einmal (nicht bei jeder Drehung auf dem Ziel)
    // „Geschafft“ nur einmal: erst „Zum Anfang“ (oder neu laden) setzt es zurück
    // erst 0,5 s später, falls Niki gleich danach noch gegen eine Mauer fährt
    if (aufgabeGeloest() && !geloestGemeldet) {
      window.clearTimeout(gewinnTimer);
      gewinnTimer = window.setTimeout(() => {
        if (aufgabeGeloest() && !geloestGemeldet) meldeEnde(false);
        else if (zeitspiel?.ende !== undefined) beendeZeitspiel();
      }, 500);
    }
    // Spiel gegen die Zeit: am Ziel ist das Rennen vorbei (geschafft oder nicht), nach 10 s geht es zum Anfang
    if (imSpiel && welt.felder[welt.niki.x][welt.niki.y].ziel) {
      if (zeitspiel?.phase === "laeuft" && aufgabeGeloest() && !geloestGemeldet) {
        // Uhr anhalten; die Zeit meldet „Geschafft“ nach 0,5 s (zeitspielGeschafft), dann endet das Spiel
        zeitspiel.ende ??= performance.now();
        window.clearInterval(zeitspiel.uhr);
        if (zeitspiel.anzeige) zeitspiel.anzeige.textContent = formatZeit(zeitspiel.ende - zeitspiel.start);
      } else if (zeitspiel) beendeZeitspiel();
      starteRuecksetzCountdown(10, true);
    }
  } catch (e) {
    zeichne();
    if (e instanceof NikiFehler && e.anstoss) {
      merkeAnprall();
      ansicht.anstossen();
      ansicht.beschaedige(welt, e.mauer);
      ansicht.beben();
      tonAnstossen();
      // Wegpunkte bleiben nach einem Anprall aktiv (zurück nur mit „Zum Anfang“)
      if (zeitspiel?.phase === "laeuft") strafe = true;
      // wie beim Ausführen verschwinden die Schäden wieder (hier schon nach kurzer Zeit)
      window.setTimeout(() => ansicht.heile(), 2500);
    }
    melde(e instanceof NikiFehler ? e.message : `Fehler: ${(e as Error).message}`, "fehler");
  }
}
// Tastatur: W vor, A links, D rechts, S umdrehen (zweimal links), E oder Leertaste nimm auf, Q lege ab.
const TASTEN: Record<string, string[]> = {
  w: ["vorwaerts"], a: ["drehelinks"], d: ["dreherechts"], s: ["drehelinks", "drehelinks"],
  e: ["nimmauf"], " ": ["nimmauf"], q: ["legeab"],
};
document.addEventListener("keydown", (e) => {
  const folge = TASTEN[e.key.toLowerCase()];
  if (!folge || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  if ((!steuerungFeld.checked && !document.body.classList.contains("max-spielfeld")) || timer !== undefined || lauf) return;
  const ziel = e.target as HTMLElement | null;
  if (ziel?.closest("input, textarea, select, [contenteditable], .blocklyWidgetDiv, #programm, dialog")) return;
  // Leertaste auf Knöpfen löst sonst den Knopf aus; im großen Spielfeld (Zeitspiel) sammelt sie immer ein
  if (ziel instanceof HTMLButtonElement && e.key === " " && !document.body.classList.contains("max-spielfeld")) return;
  e.preventDefault();
  const knopf = (steuerleiste.hidden ? steuerkreuz : steuerleiste).querySelector<HTMLElement>(`.d-${folge[0]}`);
  knopf?.classList.add("gedrueckt");
  window.setTimeout(() => knopf?.classList.remove("gedrueckt"), 150);
  direkt(folge[0]);
  if (folge.length > 1) window.setTimeout(() => direkt(folge[1]), 220);
});

// Wer bei laufendem Programm an die Blöcke will, bekommt EINE Zeile je Programmlauf in der Konsole (Fabian 02.11.).
// A1 (Fabian 25.11.): kein Mitzählen mehr; bei jedem Versuch hellen „Stopp“ und die Zeile zweimal kurz auf
// (DOS und „Bewegung reduzieren“: 1 s fest hervorgehoben, kein Blinken). Ein neuer Versuch startet das neu.
const GESPERRT_TEXT = "Blöcke gesperrt, solange das Programm läuft. Zum Ändern auf „Anfang“ drücken.";
let laufNummer = 0;
let gesperrtZeile: { li: HTMLLIElement; lauf: number } | null = null;
let stoppHinweisTimer: number | undefined;
function stoppHinweis(zeile: HTMLElement): void {
  const ruhig = document.documentElement.classList.contains("dos") || document.documentElement.classList.contains("ruhig") || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const klasse = ruhig ? "stopp-fest" : "stopp-blinkt";
  window.clearTimeout(stoppHinweisTimer);
  for (const e of [stoppKnopfA1(), zeile]) {
    if (!e) continue;
    e.classList.remove("stopp-blinkt", "stopp-fest");
    void e.offsetWidth; // Animation neu starten
    e.classList.add(klasse);
  }
  stoppHinweisTimer = window.setTimeout(() => {
    for (const e of [stoppKnopfA1(), zeile]) e?.classList.remove("stopp-blinkt", "stopp-fest");
  }, ruhig ? 1000 : 850);
}
const stoppKnopfA1 = () => document.getElementById("stopp");
for (const ort of ["programm", "kurzschrift"]) {
  document.getElementById(ort)?.addEventListener(
    "pointerdown",
    () => {
      if (!document.body.classList.contains("bloecke-gesperrt")) return;
      const z = gesperrtZeile;
      if (!z || z.lauf !== laufNummer || !z.li.isConnected) gesperrtZeile = { li: melde(GESPERRT_TEXT), lauf: laufNummer };
      stoppHinweis(gesperrtZeile!.li);
    },
    true,
  );
}
// G1 (Fabian 02.11.): Hinweisleiste unten mittig auf der Programmfläche, solange die Blöcke gesperrt sind
const sperrHinweis = document.createElement("div");
sperrHinweis.className = "sperr-hinweis";
sperrHinweis.setAttribute("aria-hidden", "true");
sperrHinweis.innerHTML = '<span class="sh-text">🔒 Programm läuft · zum Ändern auf „Anfang“</span><span class="sh-dos">[GESPERRT] PROGRAMM LÄUFT · ERST ANFANG</span>';
$("programm").append(sperrHinweis);
function setzeSperrHinweis(): void {
  // mittig zwischen Blockauswahl und rechtem Rand der Programmfläche
  const flaeche = $("programm").getBoundingClientRect();
  const auswahl = document.querySelector(".blocklyFlyout")?.getBoundingClientRect();
  const links = auswahl && auswahl.width ? auswahl.right - flaeche.left : 0;
  sperrHinweis.style.maxWidth = `${Math.max(160, flaeche.width - links - 16)}px`; // schmale Fläche: zweizeilig
  const halb = sperrHinweis.offsetWidth / 2;
  // nicht über die Blockauswahl, und nicht über den rechten Rand hinaus
  const mitte = Math.min(Math.max(links + (flaeche.width - links) / 2, links + halb + 8), flaeche.width - halb - 8);
  sperrHinweis.style.left = `${mitte}px`;
}
function sperreDirekt(): void {
  const gesperrt = timer !== undefined || lauf !== null;
  document.body.classList.toggle("programm-laeuft", gesperrt); // iPad: Meldungen über den Spielfeld-Knöpfen
  for (const k of document.querySelectorAll<HTMLButtonElement>(".direkt-knopf")) k.disabled = gesperrt;
  // Blöcke und Kurzschrift lassen sich nicht ändern, solange das Programm läuft oder pausiert
  if (workspace.isReadOnly() !== gesperrt) workspace.setIsReadOnly(gesperrt);
  $<HTMLTextAreaElement>("kurz").readOnly = gesperrt;
  document.body.classList.toggle("bloecke-gesperrt", gesperrt);
  if (gesperrt) setzeSperrHinweis();
}

const steuerungFeld = $<HTMLInputElement>("steuerung-zeigen");
const touch = matchMedia("(pointer: coarse)");
function zeigeSteuerung(): void {
  const gross = document.body.classList.contains("max-spielfeld");
  const an = steuerungFeld.checked || gross; // in „max“ immer
  if (gross) {
    // In der Bau-Ansicht: am Rechner die Leiste links, auf dem iPad das schwebende Steuerkreuz
    if (steuerkreuz.parentElement !== document.body) document.body.append(steuerkreuz);
    steuerleiste.hidden = touch.matches;
    steuerkreuz.hidden = !touch.matches;
    requestAnimationFrame(() => document.dispatchEvent(new Event("niki-bau")));
    window.setTimeout(legeAusgabe, 150); // hochkant: Ausgabe neben dem Steuerkreuz
    return;
  }
  // Steuerungs-Lasche unten rechts: aufgeklappt sitzen Leiste bzw. Steuerkreuz (iPad) im Unterteil unter der Konsole
  const unterteil = document.getElementById("steuer-unterteil");
  // Am iPad schaltet die Lasche das schwebende, verschiebbare Steuerkreuz; am Rechner klappt die Leiste unter der Konsole auf
  if (steuerkreuz.parentElement !== document.body) document.body.append(steuerkreuz);
  unterteil?.classList.toggle("zu", !an || touch.matches);
  unterteil?.classList.toggle("an", an);
  if (touch.matches) requestAnimationFrame(() => document.dispatchEvent(new Event("niki-bau")));
  document.getElementById("steuer-lasche")?.setAttribute("aria-expanded", String(an));
  steuerleiste.hidden = !an || touch.matches;
  steuerkreuz.hidden = !an || !touch.matches;
  window.setTimeout(passeSpielfeldHoeheAn, 30); // aufgeklappte Leiste braucht Platz
}
steuerungFeld.checked = lies("niki.steuerung") === "an"; // standardmäßig ausgeblendet
steuerungFeld.addEventListener("change", () => {
  merke("niki.steuerung", steuerungFeld.checked ? "an" : "aus");
  zeigeSteuerung();
});
// Die Lasche schaltet dieselbe Einstellung wie „Steuerung anzeigen“
$("steuer-lasche").addEventListener("click", (e) => {
  steuerungFeld.checked = !steuerungFeld.checked;
  merke("niki.steuerung", steuerungFeld.checked ? "an" : "aus");
  zeigeSteuerung();
  (e.currentTarget as HTMLElement).blur();
});
touch.addEventListener("change", zeigeSteuerung);
zeigeSteuerung();

// Das Steuerkreuz lässt sich am Griff verschieben; die Lage wird gemerkt (als Anteil der freien Fläche).
function kreuzSpielraum(): { huelle: DOMRect; maxL: number; maxO: number } {
  const huelle = steuerkreuz.parentElement!.getBoundingClientRect();
  return { huelle, maxL: Math.max(1, huelle.width - steuerkreuz.offsetWidth), maxO: Math.max(1, huelle.height - steuerkreuz.offsetHeight) };
}
function setzeKreuzLage(links: number, oben: number): void {
  // Lage als Anteil des sichtbaren Bildes: Das Kreuz bleibt immer ganz im Bild, auch beim Drehen des iPads.
  const rand = 16; // Platz für den Griff, der etwas übersteht
  // Versteckt hat das Kreuz die Breite 0; dann mit seiner üblichen Größe rechnen, sonst landet es rechts außerhalb.
  const maxL = Math.max(rand, innerWidth - (steuerkreuz.offsetWidth || 176) - rand);
  const maxO = Math.max(rand, innerHeight - (steuerkreuz.offsetHeight || 180) - rand);
  steuerkreuz.style.left = `${rand + Math.min(1, Math.max(0, links)) * (maxL - rand)}px`;
  steuerkreuz.style.top = `${rand + Math.min(1, Math.max(0, oben)) * (maxO - rand)}px`;
  steuerkreuz.style.right = steuerkreuz.style.bottom = "auto";
}
let kreuzLage: [number, number] | null = null;
window.addEventListener("resize", () => kreuzLage && setzeKreuzLage(...kreuzLage));
document.addEventListener("niki-bau", () => requestAnimationFrame(() => {
  if (kreuzLage) setzeKreuzLage(...kreuzLage);
  window.setTimeout(legeAusgabe, 120);
}));
try {
  const lage = JSON.parse(lies("niki.kreuz") ?? "null") as [number, number] | null;
  if (lage) {
    kreuzLage = lage;
    requestAnimationFrame(() => setzeKreuzLage(...lage));
  }
} catch {
  /* keine gemerkte Lage */
}
griff.addEventListener("pointerdown", (ev) => {
  ev.preventDefault();
  try {
    griff.setPointerCapture(ev.pointerId);
  } catch {
    // ohne Zeiger-Bindung geht es auch
  }
  const start = steuerkreuz.getBoundingClientRect();
  const dx = ev.clientX - start.left;
  const dy = ev.clientY - start.top;
  const bewege = (e: PointerEvent) => {
    const rand = 16; // Platz für den Griff, der etwas übersteht
    const breit = Math.max(1, innerWidth - (steuerkreuz.offsetWidth || 176) - 2 * rand);
    const hoch = Math.max(1, innerHeight - (steuerkreuz.offsetHeight || 180) - 2 * rand);
    kreuzLage = [(e.clientX - dx - rand) / breit, (e.clientY - dy - rand) / hoch];
    setzeKreuzLage(...kreuzLage);
  };
  const ende = () => {
    griff.removeEventListener("pointermove", bewege);
    if (kreuzLage) merke("niki.kreuz", JSON.stringify(kreuzLage));
    legeAusgabe(); // großes Spielfeld hochkant: Ausgabe neben dem Kreuz
  };
  griff.addEventListener("pointermove", bewege);
  griff.addEventListener("pointerup", ende, { once: true });
  griff.addEventListener("pointercancel", ende, { once: true });
});

/** Zahnräder, die noch eingesammelt werden müssen (ohne Felder aus „liegenLassen“, niki30: hinter dem Ziel) */
function restScheiben(): number {
  return welt.felder.reduce((summe, sp, x) => sp.reduce((n, f, y) => n + (bleibtLiegen(x, y) ? 0 : f.scheiben), summe), 0);
}
const bleibtLiegen = (x: number, y: number) => !!aktuellerPfad && (!!liegenLassen[aktuellerPfad]?.includes(`${x},${y}`) || `${x},${y}` in (sollBelegung[aktuellerPfad] ?? {}));
/** Lagerhalle (AB4 A4): Felder, auf denen am Ende genau so viele Zahnräder liegen müssen; zählt die falsch belegten */
const falschBelegt = () => Object.entries((aktuellerPfad && sollBelegung[aktuellerPfad]) || {}).filter(([xy, n]) => { const [x, y] = xy.split(",").map(Number); return welt.felder[x]?.[y]?.scheiben !== n; }).length;
/** Liegen die Zahnräder auf den Feldern aus „liegenLassen“ noch wie am Anfang? */
function liegenGeblieben(): boolean {
  return (aktuellerPfad ? liegenLassen[aktuellerPfad] ?? [] : []).every((xy) => {
    const [x, y] = xy.split(",").map(Number);
    return welt.felder[x]?.[y]?.scheiben === entwurf.felder[x]?.[y]?.scheiben;
  });
}
/** Was vor dem Ziel noch fehlt (Zahnräder, Wegpunkte); leer = das Ziel darf grün werden. */
function offeneAufgaben(): string[] {
  const offen: string[] = [];
  const rest = entwurf.felder.flat().some((f) => f.scheiben > 0) ? restScheiben() : 0;
  if (rest > 0) offen.push(rest === 1 ? "1 Zahnrad liegt noch" : `${rest} Zahnräder liegen noch`);
  if (falschBelegt()) offen.push("die Regale sind noch nicht richtig belegt");
  const wp = fehlendeWegpunkte();
  if (wp) offen.push(wp === 1 ? "1 Wegpunkt fehlt" : `${wp} Wegpunkte fehlen`);
  return offen;
}
ansicht.zielBereit = () => offeneAufgaben().length === 0;

/** Eine Münze fliegt im Bogen vom Feld (x, y) in „Vorrat“ (rein) oder von dort zurück aufs Feld (raus). */
function fliegeMuenze(x: number, y: number, richtung: "rein" | "raus"): void {
  if (ruhigeAnsicht()) return; // Bewegung reduzieren: kein Münzflug
  const feld = svg.getBoundingClientRect();
  if (!feld.width) return; // Spielfeld ausgeblendet
  const massstab = feld.width / 640;
  const feldX = feld.left + (20 + (x + 0.5) * 40) * massstab;
  const feldY = feld.top + (20 + (y + 0.5) * 40) * massstab;
  const ziel = vorratAnzeige.getBoundingClientRect();
  if (!ziel.width) return; // Anzeige nicht sichtbar
  const vorratX = ziel.left + ziel.width / 2;
  const vorratY = ziel.top + ziel.height / 2;
  const [vonX, vonY, nachX, nachY] = richtung === "rein" ? [feldX, feldY, vorratX, vorratY] : [vorratX, vorratY, feldX, feldY];
  const muenze = document.createElement("div");
  muenze.className = "flug-muenze";
  muenze.style.width = muenze.style.height = `${Math.max(14, 25 * massstab)}px`;
  document.body.append(muenze);
  const bogen = Math.min(vonY, nachY) - 60; // höchster Punkt der Flugbahn
  const punkt = (t: number) => {
    const px = vonX + (nachX - vonX) * t;
    const py = (1 - t) * (1 - t) * vonY + 2 * (1 - t) * t * bogen + t * t * nachY;
    return `translate(${px}px, ${py}px) translate(-50%, -50%)`;
  };
  const flug = muenze.animate(
    [
      { transform: `${punkt(0)} scale(1)`, opacity: 1 },
      { transform: `${punkt(0.5)} scale(1.25) rotate(180deg)`, opacity: 1, offset: 0.5 },
      { transform: `${punkt(1)} scale(0.7) rotate(360deg)`, opacity: 0.9 },
    ],
    { duration: 650, easing: "cubic-bezier(.4, 0, .6, 1)" },
  );
  const fertig = () => {
    muenze.remove();
    if (richtung === "rein") {
      vorratAnzeige.classList.remove("geaendert");
      void vorratAnzeige.offsetWidth;
      vorratAnzeige.classList.add("geaendert");
    }
  };
  flug.onfinish = fertig;
  window.setTimeout(fertig, 1200); // falls die Animation ausbleibt
}

/** Ereignisse nach einer Anweisung: Aufnehmen, Ablegen, Ziel betreten. */
function meldeSchritt(typ: string | undefined): void {
  const { x, y } = welt.niki;
  if (typ === "vorwaerts") {
    schritte++;
    konto.zaehle("meter"); // 1 Feld = 1 m
    if (zeitspiel?.phase === "laeuft") zeitspiel.meter++;
  }
  if (typ === "nimmauf") konto.zaehle("zahnraeder");
  if (typ === "nimmauf") {
    aufgesammelt++;
    ansicht.aufnehmen(x, y);
    fliegeMuenze(x, y, "rein");
    tonAufnehmen(aufgesammelt);
  } else if (typ === "legeab") {
    fliegeMuenze(x, y, "raus");
    tonSetzen("scheibe");
  } else if (typ === "vorwaerts" && welt.felder[x][y].ziel && !geloestGemeldet) {
    // nach „Geschafft“ nicht noch einmal (erst wieder nach „Zum Anfang“)
    const offen = offeneAufgaben();
    if (zeitspiel?.anprall) melde("Ziel erreicht, aber Niki ist in diesem Rennen gegen eine Mauer gefahren. Starte das Spiel gegen die Zeit noch einmal.", "fehler");
    else if (angestossen) melde("Ziel erreicht, aber Niki ist vorher gegen eine Mauer gefahren. Mit „Anfang“ noch einmal.", "fehler");
    else if (offen.length) {
      melde(`Zu früh am Ziel: ${offen.join(", ")}.`, "fehler");
      ansicht.zeigeFehlendes();
    }
  }
}

/** Am Ende: wie viele Blöcke das Programm hat, wie weit Niki gefahren ist, was er eingesammelt hat. */
function meldeStatistik(): void {
  const bloecke = workspace.getAllBlocks(false).filter((b) => !b.isShadow() && b.type !== "programm").length;
  const mz = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;
  melde(
    `Statistik: ${mz(bloecke, "Block", "Blöcke")}, ${mz(schritte, "Schritt", "Schritte")}, ${mz(aufgesammelt, "Zahnrad", "Zahnräder")} aufgesammelt.`,
    "statistik",
  );
}

/** Am Programmende: gelöst (grün), nicht gelöst (rot) oder einfach beendet. */
// Level-Infos: Ziel und empfohlene Bausteine laut Arbeitsblatt; erscheinen nur in der Konsole.
let levelInfo: LevelInfo | null = null;
/** Welche Bausteinarten das Programm benutzt (nur aktive Blöcke im Programm und in eigenen Anweisungen). */
// ---------- Lesezeichen ----------
/** Schlüssel des offenen Levels (wie bei den Bestzeiten); leer bei einer neuen Welt. */
const lzLevel = () => aktuellesLevel;
let goldTabelle: Record<string, number> = {};
/** Level, in denen es Gold auch ohne Schleife gibt (nur Anweisungen geübt) */
let ohneSchleife = new Set<string>();
/** Level, in denen es Gold nur mit einer eigenen Anweisung gibt (AB5) */
let mitEigenerAnweisung = new Set<string>();
/** Level, in denen es Gold nur mit mindestens so vielen Zählschleifen gibt (AB2 niki13–18, wie im Arbeitsheft) */
let mitZaehlschleife: Record<string, number> = {};
/** Level, in denen es Gold nur mit „solange … wiederhole“ gibt (AB2 niki22–33, Kap. 5–7: die Schleife braucht eine Abfrage) */
let mitWiederholschleife = new Set<string>();
/** Level, in denen es Gold nur mit „wenn … dann“ gibt (AB2 niki26–27, niki31–33, Kap. 6/7) */
let mitVerzweigung = new Set<string>();
/** Level, in denen es auch Silber erst mit „solange … wiederhole“ gibt, ohne nur „geschafft“ (AB2 niki22–33) */
let silberMitWiederholschleife = new Set<string>();
/** Level, in denen es Gold nur mit einer Schleife in einer Schleife gibt (Jg6 Kap. 8: niki29, niki30, AB3 A1–A4) */
let mitSchachtelung = new Set<string>();
/** Level, in denen es Gold nur mit „und“ oder „oder“ gibt (Jg6 Kap. 9: niki31, niki33) */
let mitUndOder = new Set<string>();
/** Felder „x,y“, deren Zahnräder liegen bleiben müssen (AB2 niki30: hinter dem Ziel) */
let liegenLassen: Record<string, string[]> = {};
/** Felder „x,y“ mit der Anzahl Zahnräder, die dort am Ende liegen müssen (AB4 A4 Lagerhalle: Regale) */
let sollBelegung: Record<string, Record<string, number>> = {};
/** Unsichtbare Prüfung (AB2 niki22, niki24 ohne Zielflagge; niki19–21 einmal an der Mauer entlang): Felder „x,y“, über die Niki fahren muss, und das Feld, auf dem er am Ende steht („start“ = Startfeld) */
type Pruefung = { besuchen?: string[]; ende: string; hinweisBesuchen?: string; hinweisEnde: string };
let pruefung: Record<string, Pruefung> = {};
/** Felder, über die Niki in diesem Lauf gefahren ist (für die unsichtbare Prüfung) */
const befahren = new Set<string>();
const pruefungJetzt = () => (aktuellerPfad ? pruefung[aktuellerPfad] : undefined);
const pruefungEndeOk = (p: Pruefung) => (p.ende === "start" ? `${welt.start.x},${welt.start.y}` : p.ende) === `${welt.niki.x},${welt.niki.y}`;
const pruefungBesuchtOk = (p: Pruefung) => (p.besuchen ?? []).every((f) => befahren.has(f));
/** Level, die geschafft sind, sobald der Vorrat leer ist (und alle Wegpunkte befahren, AB3 A_7) */
let vorratLeer = new Set<string>();
/** Level, die geschafft sind, wenn auf jedem Wegpunkt ein Zahnrad liegt (AB3 A_7: am Ende jedes Ganges) */
let wegpunkteBelegt = new Set<string>();
/** Level, die geschafft sind, wenn auf jedem vom Start erreichbaren Feld genau ein Zahnrad liegt (AB4 A_3 Spirale) */
let jedesFeldEins = new Set<string>();
/** Ordner, in denen es Silber nur mit Schleife gibt; ohne Schleife nur „geschafft“ (AB3) */
let silberMitSchleife = new Set<string>();
const brauchtAnweisung = (level: string) => !!aktuellerPfad && mitEigenerAnweisung.has(level);
const brauchtSchleife = (level: string) => !(aktuellerPfad && ohneSchleife.has(level));
const goldGeladen = fetch(`${import.meta.env.BASE_URL}levels/gold.json?v=${__BUILDZEIT__}`)
  .then((a) => (a.ok ? a.json() : { grenzen: {} }))
  .then((d: { grenzen?: Record<string, number>; ohneSchleife?: string[]; mitEigenerAnweisung?: string[]; mitZaehlschleife?: Record<string, number>; mitWiederholschleife?: string[]; mitVerzweigung?: string[]; silberMitWiederholschleife?: string[]; mitSchachtelung?: string[]; mitUndOder?: string[]; liegenLassen?: Record<string, string[]>; sollBelegung?: Record<string, Record<string, number>>; pruefung?: Record<string, Pruefung>; vorratLeer?: string[]; wegpunkteBelegt?: string[]; jedesFeldEins?: string[]; silberMitSchleife?: string[] }) => {
    goldTabelle = d.grenzen ?? {};
    ohneSchleife = new Set(d.ohneSchleife ?? []);
    mitEigenerAnweisung = new Set(d.mitEigenerAnweisung ?? []);
    mitZaehlschleife = d.mitZaehlschleife ?? {};
    mitWiederholschleife = new Set(d.mitWiederholschleife ?? []);
    mitVerzweigung = new Set(d.mitVerzweigung ?? []);
    silberMitWiederholschleife = new Set(d.silberMitWiederholschleife ?? []);
    mitSchachtelung = new Set(d.mitSchachtelung ?? []);
    mitUndOder = new Set(d.mitUndOder ?? []);
    liegenLassen = d.liegenLassen ?? {};
    sollBelegung = d.sollBelegung ?? {};
    pruefung = d.pruefung ?? {};
    vorratLeer = new Set(d.vorratLeer ?? []);
    jedesFeldEins = new Set(d.jedesFeldEins ?? []);
    wegpunkteBelegt = new Set(d.wegpunkteBelegt ?? []);
    silberMitSchleife = new Set(d.silberMitSchleife ?? []);
    zeigeLesezeichen();
  })
  .catch(() => undefined);
// Für Statistik und Rang zählen nur die vorgegebenen Level (ohne Beispiele); nur sie geben Silber und Gold
let bandLevel = new Set<string>();
/** Gibt das offene Level Silber oder Gold? Nur vorgegebene Level, keine Beispiele, keine eigenen. */
const gibtBand = () => !!aktuellerPfad && bandLevel.has(aktuellerPfad);
void vorgegebenePfade().then((pfade) => {
  bandLevel = pfade;
  konto.setzeVorgegebene(pfade);
  zeigeLesezeichen();
  document.dispatchEvent(new Event("niki-lesezeichen"));
});
/** Gold-Grenze des Levels aus der Tabelle der App (eigene Level und Beispiele haben keine). */
function goldGrenze(level: string): number | undefined {
  return gibtBand() ? goldTabelle[level] : undefined;
}
/** Blöcke im Programm (mit eigenen Anweisungen, ohne Schatten- und ausgeschaltete Blöcke) und ob eine Schleife dabei ist. */
function zaehleBloecke(): { anzahl: number; schleife: boolean; anweisung: boolean; zaehl: number; solange: boolean; wenn: boolean; schachtel: boolean; undOder: boolean } {
  let schachtel = false;
  let undOder = false;
  const istSchleife = (t: string) => t === "controls_repeat_ext" || t === "schleife";
  let anzahl = 0;
  let zaehl = 0;
  let solange = false;
  let wenn = false;
  let schleife = false;
  // eigene Anweisung zählt, wenn sie definiert ist und das Programm (auch über andere Anweisungen) sie aufruft
  const definiert = new Set(definitionen().filter((b) => b.isEnabled()).map((b) => b.getFieldValue("NAME")));
  let anweisung = false;
  for (const oben of workspace.getTopBlocks(false)) {
    if (oben.type !== "programm" && oben.type !== "procedures_defnoreturn") continue;
    for (const b of oben.getDescendants(false)) {
      if (b.isShadow() || !b.isEnabled() || b.type === "programm") continue;
      anzahl++;
      if (b.type === "controls_repeat_ext" || b.type === "schleife") schleife = true;
      if (b.type === "controls_repeat_ext") zaehl++;
      if (b.type === "schleife") solange = true;
      if (b.type === "if" || b.type === "ifelse") wenn = true;
      if (b.type === "logic_operation") undOder = true;
      if (istSchleife(b.type) && b.getDescendants(false).some((d) => d !== b && d.isEnabled() && istSchleife(d.type))) schachtel = true;
      if (oben.type === "programm" && b.type === "procedures_callnoreturn" && definiert.has(b.getFieldValue("NAME"))) anweisung = true;
    }
  }
  return { anzahl, schleife, anweisung, zaehl, solange, wenn, schachtel, undOder };
}
/** Erster Punkt der Gold-Checkliste: „das Ziel erreichen“ nur mit Zielflagge; ohne Flagge „das Ende erreichen“ (niki22, niki24) oder „die Aufgabe lösen“ */
function zielWorte(level: string): [string, string] {
  if (entwurf.felder.flat().some((f) => f.ziel)) return ["das Ziel erreichen", "Ziel erreicht"];
  if (pruefung[level]) return ["das Ende erreichen", "Ende erreicht"];
  return ["die Aufgabe lösen", "Aufgabe gelöst"];
}
/** B2 Gold-Checkliste: die Punkte für Gold, vor dem Lauf (offen) und danach (abgehakt: [v] erfüllt, [x] fehlt) */
function goldListe(level: string, grenze: number): { offen: string; nachher: () => string }[] {
  const bl = (n: number) => `${n} ${n === 1 ? "Block" : "Blöcke"}`;
  const [offen, erreicht] = zielWorte(level);
  const liste = [{ offen, nachher: () => `[v] ${erreicht}` }];
  const zaehl = mitZaehlschleife[level] ?? 0;
  if (zaehl) {
    const name = zaehl === 1 ? "eine [[Zählschleife]]" : `${zaehl} [[Zählschleifen]]`;
    liste.push({
      offen: name,
      nachher: () => {
        const hat = zaehleBloecke().zaehl;
        if (hat >= zaehl) return `[v] ${zaehl === 1 ? "[[Zählschleife]]" : name} benutzt`;
        return zaehl === 1 ? "[x] [[Zählschleife]] fehlt" : `[x] ${hat} von ${zaehl} [[Zählschleifen]]`;
      },
    });
  } else if (mitWiederholschleife.has(level)) {
    liste.push({ offen: "eine Schleife [[solange … wiederhole]]", nachher: () => (zaehleBloecke().solange ? "[v] [[solange … wiederhole]] benutzt" : "[x] [[solange … wiederhole]] fehlt") });
  } else if (brauchtSchleife(level)) liste.push({ offen: "eine [[Schleife]]", nachher: () => (zaehleBloecke().schleife ? "[v] [[Schleife]] benutzt" : "[x] [[Schleife]] fehlt") });
  if (mitSchachtelung.has(level)) liste.push({ offen: "eine Schleife in einer Schleife", nachher: () => (zaehleBloecke().schachtel ? "[v] Schleife in einer Schleife benutzt" : "[x] Schleife in einer Schleife fehlt") });
  if (mitUndOder.has(level)) liste.push({ offen: "eine Bedingung mit [[und]] oder [[oder]]", nachher: () => (zaehleBloecke().undOder ? "[v] [[und]] / [[oder]] benutzt" : "[x] [[und]] / [[oder]] fehlt") });
  if (mitVerzweigung.has(level)) liste.push({ offen: "eine Verzweigung [[wenn … dann]]", nachher: () => (zaehleBloecke().wenn ? "[v] [[wenn … dann]] benutzt" : "[x] [[wenn … dann]] fehlt") });
  if (brauchtAnweisung(level)) liste.push({ offen: "eine [[eigene Anweisung]]", nachher: () => (zaehleBloecke().anweisung ? "[v] [[eigene Anweisung]] benutzt" : "[x] [[eigene Anweisung]] fehlt") });
  liste.push({
    offen: `höchstens ${bl(grenze)}`,
    nachher: () => {
      const { anzahl } = zaehleBloecke();
      return anzahl <= grenze ? `[v] ${bl(anzahl)}` : `[x] ${bl(anzahl)}, !!${anzahl - grenze} zu viel!!`;
    },
  });
  return liste;
}
/** Vergibt Silber oder Gold; gibt Kopfzeile und Gold-Hinweis für die Erfolgsmeldung zurück (null: kein Band). */
function vergibBand(): { kopf: string; zeile?: string; liste?: boolean; neu: boolean } | null {
  const level = lzLevel();
  // Silber und Gold nur in den vorgegebenen Leveln (nicht in eigenen Leveln und nicht in den Beispielen)
  if (!level || !gibtBand()) return null;
  const { anzahl, schleife, anweisung, zaehl, solange, wenn, schachtel, undOder } = zaehleBloecke();
  const grenze = goldGrenze(level);
  const mitSchleife = brauchtSchleife(level);
  const mitAnweisung = brauchtAnweisung(level);
  const gold = grenze !== undefined && anzahl <= grenze && (schleife || !mitSchleife) && (anweisung || !mitAnweisung) && zaehl >= (mitZaehlschleife[level] ?? 0) && (solange || !mitWiederholschleife.has(level)) && (wenn || !mitVerzweigung.has(level)) && (schachtel || !mitSchachtelung.has(level)) && (undOder || !mitUndOder.has(level));
  // B2 (Fabian 03.11.): dieselbe Liste wie auf der Start-Karte, abgehakt
  const liste = grenze !== undefined ? goldListe(level, grenze).map((p) => p.nachher()).join("\n") : undefined;
  // AB3: ohne Schleife nur „geschafft“, Silber erst mit Schleife; niki22–33: Silber erst mit „solange“ (Fabian 03.11.)
  if ((!schleife && silberMitSchleife.has(level.split("/")[0])) || (!solange && silberMitWiederholschleife.has(level))) {
    const neu = !konto.lesezeichen(level).g;
    konto.setzeLesezeichen(level, { g: true });
    if (liste) return { kopf: "Geschafft!", zeile: liste, liste: true, neu };
    const zaehl = !levelInfo?.bausteine.includes("Wiederholschleife");
    return { kopf: "Geschafft!", zeile: `Für Silber: eine Schleife [[${zaehl ? "wiederhole … mal" : "solange … wiederhole"}]]`, neu };
  }
  const vorher = konto.lesezeichen(level).p;
  konto.setzeLesezeichen(level, { p: gold ? "gold" : "silber" });
  const neu = vorher !== konto.lesezeichen(level).p;
  if (!liste) return { kopf: "Geschafft! Silber", neu }; // einfache Level: kein Gold, keine Gold-Hinweise
  return { kopf: gold ? "Geschafft! Gold" : "Geschafft! Silber", zeile: liste, liste: true, neu };
}
const lzBehaelter = $("lesezeichen");
/** Zeichnet die Lesezeichen an der Kopfleiste; neu: das Band vom Spiel fällt herein. */
function zeigeLesezeichen(neu = false): void {
  const level = lzLevel();
  lzBehaelter.hidden = !level;
  document.body.classList.toggle("mit-lesezeichen", !!level);
  window.setTimeout(passeLeistenAn, 0);
  if (!level) return lzBehaelter.replaceChildren();
  const lz = konto.lesezeichen(level);
  const dunkel = document.documentElement.dataset.thema === "dunkel";
  const knopf = (art: "g" | "l", text: string) => {
    const k = document.createElement("button");
    k.type = "button";
    const an = !!lz[art];
    k.setAttribute("aria-pressed", String(an));
    k.title = `${text}: ${an ? "an" : "aus"} (zum Umschalten antippen)`;
    k.setAttribute("aria-label", text);
    k.innerHTML = bandKopf(art, an, an ? 50 : 34, 34, dunkel) // 16 px stecken hinter dem roten Rand;
    k.dataset.art = art;
    k.addEventListener("click", () => {
      konto.setzeLesezeichen(level, { [art]: !konto.lesezeichen(level)[art] });
      zeigeLesezeichen();
    });
    return k;
  };
  const teile: HTMLElement[] = [knopf("g", "geschafft"), knopf("l", "Merken")];
  if (lz.p && gibtBand()) {
    const s = document.createElement("span");
    s.className = `lz-spiel${neu ? " lz-neu" : ""}`;
    s.dataset.art = lz.p;
    s.title = `vom Spiel vergeben: ${lz.p === "gold" ? "Gold" : "Silber"}`;
    s.innerHTML = bandKopf(lz.p, true, 58, 34, dunkel);
    // G4 (Fabian 25.10.): über ein neues Silber- oder Gold-Band läuft einmal ein Glanz, nur innerhalb der Bandform
    const html = document.documentElement.classList;
    if (neu && !html.contains("ruhig") && !html.contains("dos")) glanzUeberBand(s.querySelector("svg"));
    teile.push(s);
  }
  lzBehaelter.replaceChildren(...teile);
  lzBehaelter.title = beschreibung(lz);
}
/** Ein schräger heller Streifen (30 % der Breite, 20°) läuft einmal von oben links nach unten rechts über das Band. */
function glanzUeberBand(band: SVGSVGElement | null): void {
  const form = band?.querySelector("path");
  if (!band || !form) return;
  const id = `lzGlanz${Date.now()}`;
  band.insertAdjacentHTML(
    "beforeend",
    `<defs><clipPath id="${id}c"><path d="${form.getAttribute("d")}"/></clipPath><linearGradient id="${id}v" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <g clip-path="url(#${id}c)"><g transform="translate(-25 -30)"><rect x="-5" y="-40" width="10" height="140" fill="url(#${id}v)" transform="rotate(20)"/>
    <animateTransform attributeName="transform" type="translate" from="-25 -30" to="60 40" begin="0.6s" dur="0.8s" fill="freeze" calcMode="spline" keyTimes="0;1" keySplines=".42 0 .58 1"/></g></g>`,
  );
}
/** K2 Start-Karte: Zeilen unter dem Gruß, „Ziel: …“ und wofür es Gold und Silber gibt */
function startZeilen(info: LevelInfo | null): string[] {
  const zeilen: string[] = [];
  if (info) zeilen.push(`Ziel: ${info.ziel}`);
  const level = lzLevel();
  const etiketten = (b: Baustein[]) => b.map((x) => `[[${x}]]`).join(" ");
  if (level && gibtBand()) {
    const g = goldGrenze(level);
    const [offen] = zielWorte(level);
    const silber = silberMitWiederholschleife.has(level)
      ? `~Silber: ${offen}, mit einer Schleife [[solange … wiederhole]].`
      : silberMitSchleife.has(level.split("/")[0])
        ? `~Silber: ${offen}, mit einer [[Schleife]].`
        : `~Silber: nur ${offen}.`;
    // B2 Gold-Checkliste (Fabian 03.11.): leere Kästchen, nach dem Lauf abgehakt (goldListe)
    if (g !== undefined) zeilen.push("Für Gold brauchst du:", ...goldListe(level, g).map((p) => `[ ] ${p.offen}`));
    zeilen.push(silber);
  } else if (info) zeilen.push(info.bausteine.length ? `Empfohlene Bausteine: ${etiketten(info.bausteine)}` : "Dafür reichen die [[Anweisungen]].");
  return zeilen;
}
new MutationObserver(() => zeigeLesezeichen()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-thema"] });
function benutzteBausteine(): Set<Baustein> {
  const art: Record<string, Baustein> = {
    vornefrei: "Abfragen", linksfrei: "Abfragen", rechtsfrei: "Abfragen", feldbelegt: "Abfragen", hatvorrat: "Abfragen", zielerreicht: "Abfragen",
    logic_negate: "Abfragen", logic_operation: "und/oder", if: "Verzweigungen", ifelse: "Verzweigungen",
    controls_repeat_ext: "Zählschleife", schleife: "Wiederholschleife", procedures_callnoreturn: "Eigene Anweisungen",
  };
  const benutzt = new Set<Baustein>();
  for (const oben of workspace.getTopBlocks(false)) {
    if (oben.type !== "programm" && oben.type !== "procedures_defnoreturn") continue;
    for (const b of oben.getDescendants(false)) if (b.isEnabled() && art[b.type]) benutzt.add(art[b.type]);
  }
  return benutzt;
}

/** K2 Ergebnis-Karte: kurz, ob die laut Arbeitsblatt vorgesehenen Bausteine benutzt wurden, z. B. „ideal mit [[Zählschleife]]“ (oder null) */
function kurzBausteine(): string | null {
  if (!levelInfo?.bausteine.length) return null;
  const benutzt = benutzteBausteine();
  const erwartet = levelInfo.bausteine;
  const hat = (b: Baustein) => benutzt.has(b) || (b === "Zählschleife" && benutzt.has("Wiederholschleife"));
  const fehlt = erwartet.filter((b) => !hat(b));
  if (!fehlt.length) return `ideal mit ${erwartet.map((b) => `[[${b}]]`).join(" ")}`;
  const kuerzer = fehlt.some((b) => b === "Zählschleife" || b === "Wiederholschleife" || b === "Eigene Anweisungen");
  return `${kuerzer ? "kürzer" : "laut Arbeitsblatt"} mit ${fehlt.map((b) => `[[${b}]]`).join(" und ")}`;
}
/** K2 Ergebnis-Karte ohne Band: „11 Blöcke“ */
function bloeckeText(): string {
  const { anzahl } = zaehleBloecke();
  return `${anzahl} ${anzahl === 1 ? "Block" : "Blöcke"}`;
}
/** K2 Ergebnis-Karte, dritte Zeile: „24 Schritte · 5 von 5 Zahnrädern“ (Zahnräder nur, wenn es welche gab) */
function ergebnisZeile(): string {
  const gesamt = entwurf.felder.reduce((summe, sp, x) => sp.reduce((n, f, y) => n + (bleibtLiegen(x, y) ? 0 : f.scheiben), summe), 0);
  const teile = [`${schritte} ${schritte === 1 ? "Schritt" : "Schritte"}`];
  if (gesamt) teile.push(`${Math.min(aufgesammelt, gesamt)} von ${gesamt} ${gesamt === 1 ? "Zahnrad" : "Zahnrädern"}`);
  return teile.join(" · ");
}

// ---------- Spiel gegen die Zeit (nur in „max“) ----------
// Countdown 3, 2, 1, dann läuft die Uhr, bis alle Zahnräder eingesammelt sind und Niki am Ziel steht.
// Verglichen wird mit der letzten Zeit (nur solange die Seite offen ist) und der Bestzeit (gespeichert).
const letzteZeiten = new Map<string, number>();
/** ende: Zeitpunkt der Ankunft am Ziel (die Uhr steht, „Geschafft“ kommt erst nach 0,5 s) */
/** anprall: in diesem Rennen ist Niki gegen eine Mauer gefahren, dann gibt es kein „Geschafft“ (auch nicht nach „Zum Anfang“) */
let zeitspiel: { phase: "countdown" | "laeuft"; start: number; uhr: number | undefined; anzeige: HTMLElement | null; meter: number; ende?: number; anprall?: boolean } | null = null;
/** Zeit als Sekunden mit Millisekunden, z. B. „12,345 s“. */
function formatZeit(ms: number): string {
  return `${(ms / 1000).toFixed(3).replace(".", ",")} s`;
}
// Wer das große Spielfeld verlässt, bricht das Spiel gegen die Zeit ab (die Uhr läuft sonst weiter).
document.addEventListener("niki-bau-verlassen", () => {
  if (!zeitspiel) return;
  beendeZeitspiel();
});
function beendeZeitspiel(): void {
  if (!zeitspiel) return;
  window.clearInterval(zeitspiel.uhr);
  zeitspiel.anzeige?.remove();
  document.querySelector(".zeit-countdown")?.remove();
  zeitspiel = null;
  $("stoppuhr").classList.remove("laeuft");
}
function starteZeitspiel(): void {
  if (!zeitspiel && freigabe().zeitspiel === "aus") return;
  schliesseZeitFenster();
  if (zeitspiel) {
    beendeZeitspiel();
    return;
  }
  const gibtWas = entwurf.felder.flat().some((f) => f.scheiben > 0 || f.ziel);
  if (!gibtWas) return void melde("Für das Zeitspiel braucht die Welt Zahnräder oder ein Ziel.", "fehler");
  zumAnfang();
  melde(TASTENHILFE, "info");
  const huelle = svg.parentElement!;
  const countdown = document.createElement("div");
  countdown.className = "zeit-anzeige zeit-countdown";
  huelle.append(countdown);
  zeitspiel = { phase: "countdown", start: 0, uhr: undefined, anzeige: null, meter: 0 };
  $("stoppuhr").classList.add("laeuft");
  let n = 3;
  const zeige = () => {
    if (!zeitspiel) return;
    if (n === 0) {
      countdown.replaceChildren(Object.assign(document.createElement("span"), { textContent: "Los!" }));
      tonHallo();
      window.setTimeout(() => countdown.remove(), 600);
      zeitspiel.phase = "laeuft";
      zeitspiel.start = performance.now();
      const uhr = document.createElement("div");
      uhr.className = "zeit-anzeige zeit-uhr";
      huelle.append(uhr);
      zeitspiel.anzeige = uhr;
      const tick = () => {
        if (!zeitspiel) return;
        const t = performance.now() - zeitspiel.start;
        // nach 5 Minuten ist das Spiel vorbei, das Level geht zum Anfang
        if (t > MAX_LAUFZEIT) {
          beendeZeitspiel();
          zumAnfang(0, true);
          melde("Die 5 Minuten für das Spiel gegen die Zeit sind um. Versuch es gleich noch einmal!", "fehler");
          return;
        }
        uhr.textContent = formatZeit(t);
      };
      tick();
      zeitspiel.uhr = window.setInterval(tick, 47);
      return;
    }
    countdown.replaceChildren(Object.assign(document.createElement("span"), { textContent: String(n) }));
    tonSetzen("niki");
    n--;
    window.setTimeout(zeige, 900);
  };
  zeige();
}
/** Aufgabe gelöst: Zeit stoppen, mit letzter und bester Zeit vergleichen, nur die Bestzeit speichern.
 *  Liefert true, wenn das Stoppuhr-Fenster (Z2) erscheint; dann entfällt das große „Geschafft“. */
function zeitspielGeschafft(): boolean {
  if (!zeitspiel || zeitspiel.phase !== "laeuft") return false;
  const zeit = Math.round((zeitspiel.ende ?? performance.now()) - zeitspiel.start);
  // die Uhr oben rechts bleibt mit der Endzeit stehen, bis das Fenster zugeht
  const uhr = zeitspiel.anzeige;
  zeitspiel.anzeige = null;
  if (uhr) uhr.textContent = formatZeit(zeit);
  beendeZeitspiel();
  const level = aktuellesLevel || dateiname;
  const beste = konto.bestzeit(level);
  letzteZeiten.set(level, zeit);
  // K1 (Fabian 25.10.): nur eine Zeile in der Konsole, die Einzelheiten zeigt das Stoppuhr-Fenster
  const neu = beste === undefined || zeit < beste;
  if (neu) konto.setzeBestzeit(level, zeit);
  melde(`Geschafft in ${formatZeit(zeit)} (${neu ? "neue Bestzeit!" : `Bestzeit ${formatZeit(beste)}`}).`, "erfolg");
  zeigeZeitFenster(zeit, beste, uhr);
  return true;
}
/** Differenz in Sekunden mit Millisekunden, z. B. „0,412 s“ */
const formatAbstand = (ms: number) => `${(Math.abs(ms) / 1000).toFixed(3).replace(".", ",")} s`;
let schliesseZeitFenster: () => void = () => {};
// „Zum Anfang“ und „Verlassen“ schließen das Stoppuhr-Fenster
document.addEventListener("click", (e) => {
  if ((e.target as HTMLElement | null)?.closest("#anfang, #bau-anfang, #bau-verlassen")) schliesseZeitFenster();
}, true);
/** Z2: Stoppuhr-Fenster mittig über dem Spielfeld; zu mit OK, E, Leertaste, Enter, Escape oder „Zum Anfang“, sonst nach 7 s. */
function zeigeZeitFenster(zeit: number, beste: number | undefined, uhr: HTMLElement | null): void {
  schliesseZeitFenster();
  const neu = beste === undefined || zeit < beste;
  const zeile = (name: string, wert: string) => `<div class="zf-zeile"><span>${name}</span><span class="zf-punkte" aria-hidden="true"></span><b>${wert}</b></div>`;
  const fenster = document.createElement("div");
  fenster.className = `zeit-fenster${neu ? " zf-neu" : ""}`;
  fenster.setAttribute("role", "dialog");
  fenster.setAttribute("aria-label", "Geschafft");
  fenster.innerHTML = `<div class="zf-kopf"><span>Geschafft!</span></div><div class="zf-zeit">${formatZeit(zeit)}</div>${
    beste === undefined ? `<div class="zf-band">Deine erste Bestzeit!</div>`
    : neu ? `<div class="zf-band">Neue Bestzeit!</div>${zeile("alte Bestzeit", formatZeit(beste))}${zeile("schneller um", formatAbstand(beste - zeit))}`
    : `${zeile("Bestzeit", formatZeit(beste))}${zeile("fehlen noch", formatAbstand(zeit - beste))}`
  }<div class="zf-unten"><button type="button" class="zf-ok">OK</button></div>`;
  svg.parentElement!.append(fenster);
  const taste = (e: KeyboardEvent) => {
    if (!["Enter", "Escape", " ", "e", "E"].includes(e.key)) return;
    e.preventDefault();
    e.stopPropagation(); // E und Leertaste sollen Niki nicht aufnehmen lassen
    schliesseZeitFenster();
  };
  const zu = window.setTimeout(() => schliesseZeitFenster(), 7000);
  schliesseZeitFenster = () => {
    window.clearTimeout(zu);
    fenster.remove();
    uhr?.remove();
    document.removeEventListener("keydown", taste, true);
    schliesseZeitFenster = () => {};
  };
  fenster.querySelector(".zf-ok")!.addEventListener("click", () => schliesseZeitFenster());
  document.addEventListener("keydown", taste, true);
}
/** „Gegen die Zeit“ nur im großen Spielfeld und nur, wenn die Welt ein Ziel hat. */
function zeigeStoppuhr(): void {
  const gross = document.body.classList.contains("max-spielfeld");
  $("stoppuhr").hidden = !gross || freigabe().zeitspiel === "aus" || !entwurf.felder.flat().some((f) => f.ziel);
}
$("stoppuhr").addEventListener("click", () => {
  $("stoppuhr").blur(); // sonst drückt die Leertaste den Knopf statt einzusammeln
  starteZeitspiel();
});
// Taste T startet (oder beendet) das Spiel gegen die Zeit, wie der Knopf „[T] Gegen die Zeit“
document.addEventListener("keydown", (e) => {
  if (e.key.toLowerCase() !== "t" || e.ctrlKey || e.metaKey || e.altKey || e.repeat || $("stoppuhr").hidden) return;
  if ((e.target as HTMLElement | null)?.closest("input, textarea, select, [contenteditable], .blocklyWidgetDiv, dialog")) return;
  e.preventDefault();
  starteZeitspiel();
});
const TASTENHILFE = "Tasten: W vor, A links drehen, D rechts drehen, S umdrehen, E oder Leertaste nimm auf, Q lege ab.";

// iPad: Nach „Geschafft“ bleibt die Konsole 5 s oben eingeblendet und gleitet dann nach unten.
let konsoleTimer: number | undefined;
// K2 (Fabian 25.11.): statt oben einzublenden klappt die Konsole nach 3 s unten auf und bleibt bis zum nächsten Tipp offen
function konsoleOben(): void {
  window.clearTimeout(konsoleTimer);
  autoKonsole(null, 3000);
}
function konsoleRunter(): void {
  if (!document.body.classList.contains("konsole-oben") && !document.body.classList.contains("konsole-gross")) return;
  document.body.classList.add("konsole-runter");
  window.setTimeout(() => document.body.classList.remove("konsole-oben", "konsole-gross", "konsole-runter"), 420);
}
void konsoleRunter; // alter Weg (oben einblenden) bleibt nur für laufende Programme

let geloestGemeldet = false;
/** Niki ist in diesem Versuch gegen eine Mauer gefahren: dann gibt es kein „Geschafft“ (zurück mit „Zum Anfang“). */
let angestossen = false;
/** wartet 0,5 s, bevor eine direkt gesteuerte Lösung als geschafft gilt */
let gewinnTimer: number | undefined;
function merkeAnprall(): void {
  angestossen = true;
  if (zeitspiel?.phase === "laeuft") zeitspiel.anprall = true;
  window.clearTimeout(gewinnTimer);
  if (zeitspiel?.ende !== undefined) beendeZeitspiel(); // am Ziel angehalten, dann doch angestoßen: kein „Geschafft“
}
/** W1 (Fabian 25.11.): nach einem geschafften Labyrinth- oder Knobel-Level drei Knöpfe unter der Erfolgsmeldung:
 *  „Nächstes Level“ (nach dem letzten „Zur Übersicht“), „Zu den Leveln“ und „Nochmal für Gold“ mit Hinweis, was fehlt
 *  (ohne Gold im Level nur die ersten beiden). Das Layout der Meldung bleibt, die Knöpfe stehen darunter. */
async function weiterKnoepfe(li: HTMLLIElement): Promise<void> {
  const pfad = aktuellerPfad;
  // L3 (Fabian 25.11.): auch in AB2 bis AB5, nicht bei den Beispielen
  const gruppe = (await ladeGruppen()).find((g) => g.name !== "Beispiele" && g.levels.some((l) => l.pfad === pfad));
  const bereich = gruppe?.name ?? "";
  const nr = gruppe?.levels.findIndex((l) => l.pfad === pfad) ?? -1;
  if (!gruppe || nr < 0 || !li.isConnected) return;
  const naechstes = gruppe.levels[nr + 1];
  const knopf = (text: string, klasse: string, klick: () => void) => {
    const k = document.createElement("button");
    k.type = "button";
    k.className = `weiter-knopf ${klasse}`;
    k.textContent = text;
    k.addEventListener("click", klick);
    return k;
  };
  const zuDenLeveln = () => void zeigeLevelwahl((text, name, p) => oeffneWelt(text, name, p), bereich);
  const reihe = document.createElement("span");
  reihe.className = "weiter-reihe";
  if (naechstes) {
    const [nummer, ...rest] = naechstes.titel.split(" ");
    // Labyrinth und Knobeln: Nummer „Name“, sonst der ganze Titel in Anführungszeichen (z. B. „Niki 2“, „A2 Gang“)
    const titel = /^\d+$/.test(nummer) && rest.length ? `${nummer} „${rest.join(" ")}“` : `„${naechstes.titel}“`;
    reihe.append(
      knopf(`Nächstes Level: ${titel} →`, "primaer", async () => {
        const text = await ladeLevelText(naechstes.pfad);
        oeffneWelt(text, naechstes.pfad.split("/").pop()!, naechstes.pfad);
      }),
      knopf("Zu den Leveln", "neben", zuDenLeveln),
    );
  } else {
    // G6 (Fabian 25.11.): nach dem letzten Level eines Ordners weiter mit dem ersten Level des nächsten Ordners
    // (Reihenfolge wie in der Levelauswahl, ohne Beispiele); gesperrt oder letzter Ordner: „Zur Übersicht“
    const ordner = (await ladeGruppen()).filter((g) => g.name !== "Beispiele" && g.levels.length);
    const folgt = ordner[ordner.findIndex((g) => g.name === bereich) + 1];
    const goldFehlt = folgt?.name === "Knobeln" ? knobelGoldFehlt() : 0;
    const erstes = folgt?.levels[0];
    if (folgt && erstes && !goldFehlt && !ordnerGesperrt(folgt.name)) {
      reihe.append(
        knopf(`Weiter mit ${folgt.name} →`, "primaer", async () => {
          const text = await ladeLevelText(erstes.pfad);
          oeffneWelt(text, erstes.pfad.split("/").pop()!, erstes.pfad);
        }),
        knopf("Zu den Leveln", "neben", zuDenLeveln),
      );
    } else {
      reihe.append(knopf("Zur Übersicht", "primaer", zuDenLeveln));
      if (folgt && goldFehlt) {
        const z = document.createElement("span");
        z.className = "zeile weiter-hinweis";
        z.textContent = `${folgt.name} ab 15 Gold: noch ${goldFehlt} Gold`;
        li.append(z);
      }
    }
  }
  // Gold: nur wenn es im Level Gold gibt und es noch fehlt; der Hinweis nennt, was die Gold-Liste noch nicht abhakt
  const grenze = goldGrenze(pfad);
  let hinweis: HTMLElement | null = null;
  // „Hier bleiben“ entfällt (Fabian 25.11.), damit die Knöpfe in eine Zeile passen
  if (grenze !== undefined && konto.lesezeichen(pfad).p !== "gold") {
    const fehlt = goldListe(pfad, grenze).filter((p) => p.nachher().startsWith("[x]")).map((p) => p.offen);
    hinweis = document.createElement("span");
    hinweis.className = "zeile weiter-hinweis";
    hinweis.append(...mitEtiketten(`Für Gold: ${(fehlt.length ? fehlt : goldListe(pfad, grenze).map((p) => p.offen)).join(" und ")}`));
    reihe.append(knopf("Nochmal für Gold", "neben", () => zumAnfang()));
  }
  if (hinweis) li.append(hinweis);
  li.append(reihe);
}
/** gibt true zurück, wenn die Ergebnis-Karte kam (dann keine eigene Statistik-Zeile) */
function meldeEnde(mitBausteinen = true): boolean {
  if (aufgabeGeloest() && geloestGemeldet) {
    melde("Das Ziel hast du schon erreicht. Mit „Anfang“ geht es noch einmal von vorn.");
    return false;
  }
  if (aufgabeGeloest()) {
    geloestGemeldet = true;
    konsoleOben();
    const imRennen = zeitspielGeschafft();
    if (!imRennen) ansicht.freuen(welt.niki.x, welt.niki.y);
    if (imRennen && !mitBausteinen) {
      tonErfolg("zeit");
      return true;
    } // Spiel gegen die Zeit: nur die eine Zeile aus zeitspielGeschafft (K1)
    // eine Meldung: fette Kopfzeile (mit Lesezeichen), darunter Gold-Hinweis und Bausteine
    const band = mitBausteinen ? vergibBand() : null;
    // E2: der Ton verrät, was es geworden ist (erst nach vergibBand)
    const stufe = band?.kopf.includes("Gold") ? "gold" : band?.kopf.includes("Silber") ? "silber" : "geschafft";
    tonErfolg(imRennen ? "zeit" : stufe);
    // K2 (Fabian 02.11.): eine Ergebnis-Karte. Kopf, dann Blöcke (oder was für Gold fehlt) mit Bausteinen, dann Schritte und Zahnräder.
    // Direkt gesteuert (ohne Programm) nur die Kopfzeile.
    const fuerGold = band?.liste || band?.zeile?.startsWith("Für Silber");
    const kurz = mitBausteinen && !fuerGold ? kurzBausteine() : null;
    const zweite = (z?: string) => (mitBausteinen ? (fuerGold ? z : [z ?? bloeckeText(), kurz].filter(Boolean).join(", ")) : undefined);
    const dritte = mitBausteinen ? ergebnisZeile() : undefined;
    if (document.documentElement.classList.contains("dos")) {
      // D2 „Sternchen-Zeile“ (Fabian 25.10.): *** GOLD *** / *** SILBER *** vor der Kopfzeile, sonst „GESCHAFFT.“
      const marke = band && stufe !== "geschafft" ? (stufe === "gold" ? "*** GOLD ***" : "*** SILBER ***") : "";
      const zeilen = [`**${marke ? band!.kopf : "GESCHAFFT."}**`, zweite(band?.zeile), dritte];
      const li = melde(zeilen.filter(Boolean).join("\n"), "erfolg");
      li.classList.add(`dos-${stufe}`);
      if (mitBausteinen) void weiterKnoepfe(li);
      if (marke) li.querySelector("strong")?.prepend(Object.assign(document.createElement("span"), { className: "dos-marke", textContent: `${marke} ` }));
    } else {
      const zeilen = [`**${band?.kopf ?? "Geschafft! Niki freut sich."}**`, zweite(band?.zeile), dritte].filter(Boolean);
      const li = melde(zeilen.join("\n"), "erfolg");
      if (mitBausteinen) void weiterKnoepfe(li);
    }
    if (mitBausteinen) konto.geschafft(aktuellesLevel || dateiname);
    if (band) {
      zeigeLesezeichen(band.neu && !!konto.lesezeichen(lzLevel()).p);
      document.dispatchEvent(new Event("niki-lesezeichen")); // Rang am Avatar und Zahlen im Menü
    }
    return true;
  }
  const gibtZiel = entwurf.felder.flat().some((f) => f.ziel);
  const hatteScheiben = entwurf.felder.flat().some((f) => f.scheiben > 0);
  const offen: string[] = [];
  if (zeitspiel?.anprall && !angestossen) offen.push("Niki ist in diesem Rennen gegen eine Mauer gefahren (Spiel gegen die Zeit noch einmal starten)");
  if (angestossen) offen.push("Niki ist gegen eine Mauer gefahren (mit „Anfang“ noch einmal versuchen)");
  const rest = restScheiben();
  if (aktuellerPfad && jedesFeldEins.has(aktuellerPfad)) {
    const { leer, doppelt } = raumBelegung();
    if (leer) offen.push(leer === 1 ? "1 Feld ohne Zahnrad" : `${leer} Felder ohne Zahnrad`);
    if (doppelt) offen.push(doppelt === 1 ? "auf 1 Feld liegt mehr als ein Zahnrad" : `auf ${doppelt} Feldern liegt mehr als ein Zahnrad`);
  }
  if (aktuellerPfad && wegpunkteBelegt.has(aktuellerPfad)) {
    const n = wegpunkteOhneZahnrad();
    if (n) offen.push(n === 1 ? "1 Gang ohne Zahnrad am Ende" : `${n} Gänge ohne Zahnrad am Ende`);
  }
  if (aktuellerPfad && vorratLeer.has(aktuellerPfad) && welt.niki.vorrat > 0) offen.push(welt.niki.vorrat === 1 ? "1 Zahnrad ist noch im Vorrat" : `${welt.niki.vorrat} Zahnräder sind noch im Vorrat`);
  if (!liegenGeblieben()) offen.push("die Zahnräder hinter dem Ziel sollen liegen bleiben");
  const falsch = falschBelegt();
  if (falsch) offen.push(falsch === 1 ? "1 Regalfach ist noch nicht richtig belegt" : `${falsch} Regalfächer sind noch nicht richtig belegt`);
  if (hatteScheiben && rest > 0) offen.push(rest === 1 ? "1 Zahnrad liegt noch" : `${rest} Zahnräder liegen noch`);
  if (gibtZiel && !welt.felder[welt.niki.x][welt.niki.y].ziel) offen.push("Niki steht nicht auf dem Ziel");
  else if (gibtZiel && !ansicht.zielAktiv) offen.push("Niki ist noch nicht losgefahren");
  const pr = pruefungJetzt();
  if (pr && !pruefungBesuchtOk(pr)) offen.push(pr.hinweisBesuchen ?? "Niki ist noch nicht weit genug gefahren");
  else if (pr && !pruefungEndeOk(pr)) offen.push(pr.hinweisEnde);
  const wpOffen = fehlendeWegpunkte();
  if (wpOffen) offen.push(wpOffen === 1 ? "1 Wegpunkt fehlt" : `${wpOffen} Wegpunkte fehlen`);
  if (!offen.length) return false;
  meldeNichtGeschafft(offen);
  return true;
}
/** N3 (Fabian 25.11.): eine Karte statt „Statistik …“ und „Programm beendet, aber noch nicht gelöst …“:
 *  fette Kopfzeile mit dem, was fehlt, darunter wo Niki angehalten hat, ein Tipp-Kasten (nur wenn das Level einen Tipp hat)
 *  und die Knöpfe „Zum Anfang“ und „Tipp ausblenden“/„Tipp zeigen“ wie bei W1. */
function meldeNichtGeschafft(offen: string[]): void {
  const bloecke = workspace.getAllBlocks(false).filter((b) => !b.isShadow() && b.type !== "programm").length;
  const mz = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;
  const wo = `Niki hat nach ${mz(schritte, "Schritt", "Schritten")} angehalten · ${mz(bloecke, "Block", "Blöcke")} · ${mz(aufgesammelt, "Zahnrad", "Zahnräder")} aufgesammelt`;
  const li = melde(`**Noch nicht geschafft: ${offen.join(", ")}.**\n${wo}`, "fehler");
  li.classList.add("nicht-geschafft");
  const reihe = document.createElement("span");
  reihe.className = "weiter-reihe";
  const knopf = (text: string, klasse: string, klick: () => void) => {
    const k = document.createElement("button");
    k.type = "button";
    k.className = `weiter-knopf ${klasse}`;
    k.textContent = text;
    k.addEventListener("click", klick);
    return k;
  };
  reihe.append(knopf("Anfang", "primaer", () => zumAnfang()));
  // Z2 (Fabian 10.12.): Tipp nur auf Wunsch und erst ab dem dritten Fehlversuch im offenen Level; „Tipps“ aus der Werkstatt schaltet ihn ab
  if (fehlLevel !== aktuellesLevel) {
    fehlLevel = aktuellesLevel;
    fehlversuche = 0;
  }
  fehlversuche++;
  const tipp = levelInfo?.tipp;
  if (tipp && fehlversuche >= 3 && freigabe().tipps !== "aus") {
    const kasten = document.createElement("span");
    kasten.className = "zeile tipp-kasten";
    kasten.append(...mitEtiketten(`Tipp: ${tipp}`));
    kasten.hidden = true;
    li.append(kasten);
    const schalter = knopf("Tipp zeigen", "neben", () => {
      kasten.hidden = !kasten.hidden;
      schalter.textContent = kasten.hidden ? "Tipp zeigen" : "Tipp ausblenden";
    });
    reihe.append(schalter);
  }
  li.append(reihe);
}

/** Gelöst: Es gab etwas zu tun, alles ist aufgenommen und Niki steht auf einem Ziel (falls es eins gibt). */
/** Wegpunkte, auf denen am Ende kein Zahnrad liegt */
const wegpunkteOhneZahnrad = () => welt.felder.flat().filter((f) => f.wegpunkt && f.scheiben === 0).length;
/** Felder, die Niki von seinem Startfeld aus ohne Mauer erreicht: wie viele davon ohne Zahnrad und wie viele mit mehr als einem */
function raumBelegung(): { leer: number; doppelt: number } {
  const offen: [number, number][] = [[welt.start.x, welt.start.y]];
  const gesehen = new Set<string>([`${welt.start.x},${welt.start.y}`]);
  let leer = 0;
  let doppelt = 0;
  while (offen.length) {
    const [x, y] = offen.pop()!;
    const f = welt.felder[x][y];
    if (f.scheiben === 0) leer++;
    else if (f.scheiben > 1) doppelt++;
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= GROESSE || ny >= GROESSE || gesehen.has(`${nx},${ny}`) || welt.felder[nx][ny].mauer) continue;
      gesehen.add(`${nx},${ny}`);
      offen.push([nx, ny]);
    }
  }
  return { leer, doppelt };
}
function aufgabeGeloest(): boolean {
  if (angestossen || zeitspiel?.anprall) return false; // nach einem Anprall nicht mehr lösbar (im Zeitspiel das ganze Rennen nicht)
  const start = entwurf.felder.flat();
  const gibtZiel = start.some((f) => f.ziel);
  const hatteScheiben = start.some((f) => f.scheiben > 0);
  const hatWegpunkte = start.some((f) => f.wegpunkt);
  // Raum auslegen (A3 Spirale): jedes erreichbare Feld genau ein Zahnrad
  if (aktuellerPfad && jedesFeldEins.has(aktuellerPfad)) {
    const { leer, doppelt } = raumBelegung();
    return !leer && !doppelt;
  }
  // Gänge (A7): auf jedem Wegpunkt liegt ein Zahnrad
  if (aktuellerPfad && wegpunkteBelegt.has(aktuellerPfad)) return wegpunkteOhneZahnrad() === 0 && (!gibtZiel || welt.felder[welt.niki.x][welt.niki.y].ziel);
  // Vorrat ablegen: geschafft, sobald der Vorrat leer ist und alle Wegpunkte befahren sind
  if (aktuellerPfad && vorratLeer.has(aktuellerPfad)) return welt.niki.vorrat === 0 && (!gibtZiel || welt.felder[welt.niki.x][welt.niki.y].ziel) && fehlendeWegpunkte() === 0;
  // ohne Zielflagge (niki22, niki24): über bestimmte Felder fahren und auf dem richtigen Feld stehen bleiben
  const p = pruefungJetzt();
  if (p) return pruefungBesuchtOk(p) && pruefungEndeOk(p) && restScheiben() === 0 && fehlendeWegpunkte() === 0;
  if (!gibtZiel && !hatteScheiben && !hatWegpunkte) return false;
  const allesAufgenommen = restScheiben() === 0 && liegenGeblieben() && falschBelegt() === 0;
  // Ist das Startfeld das Ziel (niki19–21), zählt es erst, wenn Niki losgefahren und wiedergekommen ist
  const amZiel = !gibtZiel || (welt.felder[welt.niki.x][welt.niki.y].ziel && ansicht.zielAktiv);
  return allesAufgenommen && amZiel && fehlendeWegpunkte() === 0;
}

function pause(): number {
  const tempo = Number($<HTMLInputElement>("tempo").value);
  return Math.round(1000 * Math.pow(0.6, tempo));
}

/** Ausführen-Knopf: „Ausführen“, während des Laufs „Pause“, angehalten „Weiter“. */
const ausfuehrenKnopf = $<HTMLButtonElement>("ausfuehren");
/** S1 (Fabian 02.12.): Ausführen, Schritt und Anfang/Stopp sind gleich breit (Fabian 02.12.), so breit wie das längste Wort,
 *  das auf ihnen stehen kann („Ausführen“, „Pause“, „Weiter“, „Sicher?“, „Rückg. (5)“, „Anfang (5)“ …). So verschiebt sich nichts.
 *  Gemessen an einer unsichtbaren Kopie des Knopfs, nach jeder Größenänderung neu. */
const KOPF_WOERTER: [string, string, string][] = [["▶", "Ausführen", ""], ["❚❚", "Pause", ""], ["▶", "Weiter", ""], ["⏭", "Schritt", ""], ["⏮", "Anfang", ""], ["⏮", "Anfang (5)", "countdown"], ["↶", "Rückg. (5)", "rueckgaengig"]];
function merkeKopfBreiten(): void {
  const kopf = document.querySelector<HTMLElement>("header");
  const anfang = document.getElementById("anfang");
  if (!kopf || !anfang) return;
  if (kopf.classList.contains("kompakt") || kopf.classList.contains("mini") || matchMedia("(pointer: coarse)").matches) return void kopf.style.removeProperty("--breite-knopf");
  const probe = anfang.cloneNode(true) as HTMLElement;
  probe.removeAttribute("hidden"); // gleiche Regeln wie der echte Knopf (id bleibt kurz doppelt, die Kopie wird gleich wieder entfernt)
  probe.classList.remove("countdown", "nachfragen", "rueckgaengig");
  probe.style.cssText = "position:absolute;visibility:hidden;left:-9999px;width:auto;min-width:0;display:inline-flex";
  anfang.parentElement?.append(probe);
  let breite = 0;
  for (const [sym, wort, klasse] of KOPF_WOERTER) {
    probe.classList.remove("countdown", "nachfragen", "rueckgaengig");
    if (klasse) probe.classList.add(klasse); // in diesen Zuständen ist die Schrift anders
    const s = probe.querySelector<HTMLElement>(".sym");
    const t = probe.querySelector<HTMLElement>(".btn-text");
    if (s) s.textContent = sym;
    if (t) {
      t.textContent = wort;
      t.style.display = "inline";
    }
    breite = Math.max(breite, probe.getBoundingClientRect().width);
  }
  probe.remove();
  if (breite) kopf.style.setProperty("--breite-knopf", `${Math.ceil(breite)}px`);
}
window.addEventListener("resize", () => window.setTimeout(merkeKopfBreiten, 400));
window.setTimeout(merkeKopfBreiten, 800);
function zeigeLaufzustand(): void {
  const laeuft = timer !== undefined;
  if (!laeuft && !lauf) window.setTimeout(merkeKopfBreiten, 0);
  window.setTimeout(zeigeAnfangZustand, 0);
  if (laeuft) beschrifte(ausfuehrenKnopf, "❚❚", "Pause");
  else beschrifte(ausfuehrenKnopf, "▶", lauf ? "Weiter" : "Ausführen");
  ausfuehrenKnopf.classList.toggle("pausieren", laeuft);
  sperreDirekt();
}

/** Ein Programm läuft höchstens 5 Minuten (ohne Pausen), dann hält Niki von selbst an. */
const MAX_LAUFZEIT = 5 * 60 * 1000;
let laufzeit = 0;
let laufSeit = 0;
function ausfuehren(): void {
  if (timer !== undefined) {
    // Pause: anhalten, das Programm bleibt an dieser Stelle stehen
    window.clearTimeout(timer);
    timer = undefined;
    laufzeit += performance.now() - laufSeit;
    zeigeLaufzustand();
    return;
  }
  beendeRuecksetzCountdown();
  if (!lauf) laufzeit = 0;
  laufSeit = performance.now();
  const weiter = () => {
    if (lauf && laufzeit + performance.now() - laufSeit > MAX_LAUFZEIT) {
      stoppe();
      melde("Nach 5 Minuten angehalten. Läuft dein Programm vielleicht in einer Endlosschleife?", "fehler");
      return;
    }
    timer = einSchritt() ? window.setTimeout(weiter, pause()) : undefined;
    zeigeLaufzustand();
  };
  weiter();
}

// Spielfeld sperren: verhindert Änderungen an der Welt im Editor (Standard bei den AB-Leveln).
const sperreFeld = $<HTMLInputElement>("sperre");
function setzeSperre(an: boolean): void {
  sperreFeld.checked = an;
  if (an) waehleWerkzeugAb(); // gesperrt: kein Werkzeug ausgewählt
  document.querySelector(".werkzeuge")?.classList.toggle("gesperrt", an);
  svg.classList.toggle("gesperrt", an); // nur noch ein schwacher grauer Rahmen beim Darüberfahren
  // Auch der Startvorrat (Inventar) lässt sich dann nicht ändern.
  for (const id of ["vorrat-weniger", "vorrat-mehr"]) $<HTMLButtonElement>(id).disabled = an;
  document.querySelector(".vorrat-box")?.classList.toggle("gesperrt", an);
  if (an) ansicht.zeigeVorschau(null, "", welt);
}
sperreFeld.addEventListener("change", () => {
  setzeSperre(sperreFeld.checked);
});

// Rückgängig im Bau-Dock: Jede Änderung an der Welt legt den Stand davor ab (höchstens 40 Schritte).
const weltVorher: Welt[] = [];
function merkeFuerRueckgaengig(vorher: Welt, nachher: Welt): void {
  if (JSON.stringify(vorher) === JSON.stringify(nachher)) return;
  weltVorher.push(vorher);
  if (weltVorher.length > 40) weltVorher.shift();
}
function macheRueckgaengig(): void {
  const alt = weltVorher.pop();
  if (!alt) return void melde("Es gibt nichts zum Rückgängigmachen.");
  entwurf = alt;
  zumAnfang();
  zeigeStoppuhr();
}
/** ersatz: Werkzeug statt des gewählten (Rechtsklick löscht, R2) */
function bearbeite(x: number, y: number, ersatz?: string): void {
  const vorher = kopiereWelt(entwurf);
  bearbeiteFeld(x, y, ersatz);
  merkeFuerRueckgaengig(vorher, entwurf);
  zeigeStoppuhr();
}
let sperrMeldung: HTMLLIElement | null = null;
/** U2 (Fabian 17.12.): je AB-Ordner ein geheimer Mauerstein; gefunden gibt es einen Stern, keine Punkte */
const GEHEIM: Record<string, string> = {
  "AB2/niki20.xml": "6,8", "AB3/A_8_Labyrinth.xml": "6,7", "AB4/A_1_Labyrinth.xml": "5,10", "AB5/Kletterpark.xml": "10,9",
  // Fabian 17.12.: zehn weitere in Labyrinth und Knobeln
  "Labyrinth/2_Ausweichen.xml": "8,10", "Labyrinth/4_Stufen.xml": "9,3", "Labyrinth/6_Spirale.xml": "8,8", "Labyrinth/8_Links-Rechts.xml": "8,5", "Labyrinth/10_Irrgarten.xml": "8,7",
  "Knobeln/1_Nischen.xml": "6,13", "Knobeln/2_Schneckenhaus.xml": "8,7", "Knobeln/3_Strudel.xml": "9,5", "Knobeln/4_Serpentinen.xml": "7,12", "Knobeln/5_Holzwege.xml": "7,10",
};
let nikiKlicks: number[] = [];
/** U2/S1/R2: Klick auf den geheimen Stein des Levels (AB-Ordner, Labyrinth, Knobeln) */
function geheimKlick(x: number, y: number): void {
  let gefunden: string[] = [];
  try {
    gefunden = JSON.parse(localStorage.getItem("niki.geheim") ?? "[]");
  } catch {
    gefunden = [];
  }
  const neu = !gefunden.includes(aktuellerPfad);
  if (neu) {
    try {
      localStorage.setItem("niki.geheim", JSON.stringify([...gefunden, aktuellerPfad]));
      void konto.rufe("stern", { ordner: aktuellerPfad.split("/")[0] }).catch(() => undefined); // Werkstatt zählt die Funde, ohne Kennung
    } catch {
      /* ohne Speicher nur der Stern */
    }
  }
  // S1 (Fabian 17.12.): beim ersten Fund fliegt der Stein zu Niki, danach sagt Niki nur, dass er ihn schon hat
  if (!neu) return ansicht.schimmere(x, y, ruhigeAnsicht()); // R2: nur ein kurzer goldener Schimmer, ohne Text
  ansicht.geheimFlug(x, y, welt, ruhigeAnsicht(), () => {
    ansicht.kitzle(1200);
    ansicht.sage(`Du hast den geheimen Stein gefunden! ★ (${gefunden.filter((p) => p in GEHEIM).length + 1} von ${Object.keys(GEHEIM).length})`, welt, 4000);
  });
}
/** Klicks im gesperrten AB-Level (Fabian 17.12.): Niki erklärt, was angeklickt wurde; leere Felder und Mauern bleiben still (F1, L1) */
function klickImABLevel(x: number, y: number): void {
  const f = welt.felder[x][y];
  if (x === welt.niki.x && y === welt.niki.y) {
    // U1: dreimal schnell auf Niki kitzelt ihn, sonst sagt er das Ziel (N3)
    const jetzt = Date.now();
    nikiKlicks = [...nikiKlicks.filter((t) => jetzt - t < 1200), jetzt];
    if (nikiKlicks.length >= 3) {
      nikiKlicks = [];
      ansicht.kitzle();
      return ansicht.sage("Hihi! Hör auf, ich muss arbeiten!", welt, 3000);
    }
    return ansicht.sage(zielSatz(), welt);
  }
  if (f.mauer) {
    if (GEHEIM[aktuellerPfad] === `${x},${y}`) geheimKlick(x, y);
    return;
  }
  if (f.ziel) {
    ansicht.flattere(x, y);
    return ansicht.sage("Da will ich hin!", welt, 3000);
  }
  if (f.wegpunkt) {
    ansicht.wegpunktEffekt(`${x},${y}`, "zuck", true, 700);
    return ansicht.sage("Da muss ich drüberfahren.", welt, 3000);
  }
  if (f.scheiben > 0) return ansicht.sage("Das kann ich mit „nimm auf“ holen.", welt, 3000);
}
/** N3: das Ziel des Levels in einem Satz (bis zum ersten Punkt oder Doppelpunkt), ohne Etiketten-Zeichen */
/** vorgegebene Level, die gesperrt geöffnet werden: AB-Ordner, Labyrinth, Knobeln (Fabian 17.12.) */
const VORGEGEBEN = /^(AB\d|Labyrinth|Knobeln)\//;
function zielSatz(): string {
  const ziel = (levelInfo?.ziel ?? "").replace(/\[\[|\]\]|\*\*|!!/g, "").trim();
  const satz = ziel.split(/(?<=[.!?])\s|:\s/)[0]?.trim() ?? "";
  return satz ? (/[.!?]$/.test(satz) ? satz : `${satz}.`) : "Programmier mich mit Blöcken!";
}
function bearbeiteFeld(x: number, y: number, ersatz?: string): void {
  unberuehrt = false;
  merkeZuletzt();
  // F1/N3 (Fabian 17.12.): in den gesperrten AB-Leveln kein Wackeln, kein Ton, keine Meldung; ein Klick auf Niki zeigt das Ziel als Sprechblase
  if (sperreFeld.checked && VORGEGEBEN.test(aktuellerPfad)) return klickImABLevel(x, y);
  // geheimer Stein außerhalb der AB-Ordner: gesperrt oder ohne gewähltes Werkzeug
  const ohneWerkzeug = !ersatz && !document.querySelector('input[name="werkzeug"]:checked');
  if ((sperreFeld.checked || ohneWerkzeug) && GEHEIM[aktuellerPfad] === `${x},${y}` && entwurf.felder[x][y].mauer) return geheimKlick(x, y);
  if (sperreFeld.checked) {
    ungueltig(x, y);
    // nur einmal in der Konsole (Fabian 03.11.): steht sie schon oben, kommt keine neue dazu (auch nicht beim Ziehen);
    // weiter unten wandert die alte Zeile weg und die neue nach oben
    if (!sperrMeldung || konsole.firstElementChild !== sperrMeldung) {
      sperrMeldung?.remove();
      sperrMeldung = melde(`Das Spielfeld ist gesperrt. Zum Bearbeiten das Schloss ${document.documentElement.classList.contains("dos") ? "[#]" : "🔒"} lösen.`, "fehler");
    }
    return;
  }
  const werkzeug = ersatz ?? (document.querySelector('input[name="werkzeug"]:checked') as HTMLInputElement | null)?.value;
  if (!werkzeug) return; // kein Werkzeug gewählt
  const f = entwurf.felder[x][y];
  const s = entwurf.start;
  const vorher = { ...f };
  const nikiVorher = { ...s };
  let altesZiel: [number, number] | null = null;
  // Nikis Startfeld: keine Mauer. Münzen und Ziel dürfen dort liegen (wie in den AB-Leveln).
  const startfeld = s.x === x && s.y === y;
  switch (werkzeug) {
    case "niki":
      if (f.mauer) return ungueltig(x, y);
      // Klick auf Niki dreht ihn, sonst wird er versetzt.
      if (s.x === x && s.y === y) s.richtung = linksVon(s.richtung);
      else Object.assign(s, { x, y });
      break;
    case "mauer":
      if (s.x === x && s.y === y) return ungueltig(x, y);
      f.mauer = !f.mauer;
      if (f.mauer) Object.assign(f, { ziel: false, scheiben: 0, wegpunkt: false });
      break;
    case "scheibe":
      // Auf Mauern und dem Ziel liegen keine Münzen.
      if (f.mauer || f.ziel || f.scheiben >= 9) return ungueltig(x, y);
      f.scheiben++;
      break;
    case "loeschen":
      // Nimmt ein Zahnrad weg (bei Stapeln immer nur eines), eine Mauer, das Ziel oder einen Wegpunkt; auf leeren Feldern passiert nichts.
      if (!f.scheiben && !f.mauer && !f.ziel && !f.wegpunkt) return;
      if (f.scheiben > 0) f.scheiben--;
      else if (f.mauer) f.mauer = false;
      else if (f.ziel) f.ziel = false;
      else f.wegpunkt = false;
      break;
    case "markieren":
      if (!f.mauer) f.markiert = !f.markiert;
      break;
    case "wegpunkt":
      // höchstens einer je Feld, nicht auf Mauer oder Ziel, höchstens 8 je Spielfeld
      if (f.mauer || f.ziel) return ungueltig(x, y);
      if (!f.wegpunkt && wegpunktFelder(entwurf).length >= MAX_WEGPUNKTE) {
        melde(`Höchstens ${MAX_WEGPUNKTE} Wegpunkte pro Spielfeld. Lösche erst einen.`, "fehler");
        return ungueltig(x, y);
      }
      f.wegpunkt = !f.wegpunkt;
      break;
    case "ziel":
      if (f.mauer) return ungueltig(x, y);
      if (!f.ziel) {
        // Es gibt nur ein Ziel: ein neues ersetzt das alte.
        entwurf.felder.forEach((spalte, zx) =>
          spalte.forEach((z, zy) => {
            if (z.ziel) {
              z.ziel = false;
              altesZiel = [zx, zy];
            }
          }),
        );
      }
      f.ziel = !f.ziel;
      if (f.ziel) Object.assign(f, { scheiben: 0, wegpunkt: false }); // ein Ziel ist nur Ziel: Münzen und Wegpunkt verschwinden
      break;
  }
  entwurf.niki = { ...s };
  // Nur das Drehen per Klick auf Niki wird weich gezeigt, Versetzen landet direkt.
  const gedreht = s.x === nikiVorher.x && s.y === nikiVorher.y && s.richtung !== nikiVorher.richtung;
  zumAnfang(gedreht ? 200 : 0);
  zeigeAenderung(x, y, vorher, nikiVorher);
  // (im forEach gesetzt, deshalb hier ausdrücklich typisiert)
  const az = altesZiel as [number, number] | null;
  if (az) ansicht.entfernt("ziel", az[0], az[1]);
}

/** Hier geht das nicht: das Feld wackelt und blitzt rot, dazu ein dumpfer Ton. */
function ungueltig(x: number, y: number): void {
  ansicht.ungueltig(x, y);
  tonUngueltig();
}

/** Animation und Ton für das, was sich auf dem Feld (x, y) durch den Editor geändert hat. */
function zeigeAenderung(x: number, y: number, vorher: Feld, nikiVorher: NikiZustand): void {
  const f = entwurf.felder[x][y];
  const s = entwurf.start;
  if (s.x !== nikiVorher.x || s.y !== nikiVorher.y) {
    ansicht.nikiGesetzt();
    tonSetzen("niki");
  } else if (s.richtung !== nikiVorher.richtung) {
    tonSetzen("niki");
  }
  if (f.mauer && !vorher.mauer) {
    ansicht.eingesetzt("mauer", x, y);
    tonSetzen("mauer");
  } else if (!f.mauer && vorher.mauer) {
    ansicht.entfernt("mauer", x, y);
    tonEntfernen("mauer");
  }
  if (f.ziel && !vorher.ziel) {
    ansicht.eingesetzt("ziel", x, y);
    tonSetzen("ziel");
  } else if (!f.ziel && vorher.ziel) {
    ansicht.entfernt("ziel", x, y);
    tonEntfernen("ziel");
  }
  if (f.scheiben > vorher.scheiben) {
    ansicht.eingesetzt("scheibe", x, y);
    tonSetzen("scheibe");
  } else if (f.scheiben < vorher.scheiben) {
    ansicht.entfernt("scheibe", x, y, vorher.scheiben);
    tonEntfernen("scheibe");
  }
}

// Feld unter der Maus dezent markieren
// Berührt die Maus Niki (und läuft gerade kein Programm), kichert er und zeigt den Tipp zum Drehen.
let nikiBeruehrt = false;
let tippGezeigt = false; // die Sprechblase „Klick mich“ erscheint nur einmal
function setzeBeruehrt(an: boolean): void {
  if (an === nikiBeruehrt) return;
  nikiBeruehrt = an;
  const nikiWerkzeug = (document.querySelector('input[name="werkzeug"]:checked') as HTMLInputElement | null)?.value === "niki";
  const mitTipp = an && !tippGezeigt && !sperreFeld.checked; // gesperrt: kein „Klick mich“, Niki dreht sich dann nicht
  if (mitTipp) tippGezeigt = true;
  ansicht.nikiBeruehrt(an, welt, mitTipp, nikiWerkzeug ? "Klick mich, dann drehe ich mich!" : "Wähle „Niki“ und klick mich!");
}
/** Feld, auf dem gerade geklickt wurde: dort keine Vorschau, bis der Zeiger weiterzieht (sonst zeigt es schon den nächsten Klick) */
let vorschauAus = "";
svg.addEventListener("pointermove", (ev) => {
  if (ev.pointerType !== "mouse") return;
  const feld = ansicht.feldBei(ev.clientX, ev.clientY);
  ansicht.zeigeHover(feld);
  const werkzeug = mauerZug?.rechts ? "loeschen" : ((document.querySelector('input[name="werkzeug"]:checked') as HTMLInputElement | null)?.value ?? "");
  if (vorschauAus && `${feld}` !== vorschauAus) vorschauAus = "";
  ansicht.zeigeVorschau(timer === undefined && !lauf && !sperreFeld.checked && !vorschauAus ? feld : null, werkzeug, welt);
  setzeBeruehrt(!!feld && feld[0] === welt.niki.x && feld[1] === welt.niki.y && timer === undefined && !lauf);
});
svg.addEventListener("pointerleave", () => {
  ansicht.zeigeHover(null);
  ansicht.zeigeVorschau(null, "", welt);
  setzeBeruehrt(false);
});


// Mauern lassen sich auch ziehen: Gedrückt halten und über die Felder fahren. Das erste Feld entscheidet,
// ob gesetzt oder entfernt wird; danach werden nur Felder geändert, die noch nicht so sind.
// Mit „Löschen“ wird beim Ziehen alles auf dem Weg entfernt.
// Auch „Feld markieren“ geht durch Ziehen; das erste Feld entscheidet, ob markiert oder entmarkiert wird.
/** rechts: mit der rechten Maustaste gedrückt, dann wird wie mit „Löschen“ entfernt (R2) */
let mauerZug: { setzen: boolean; loeschen: boolean; markieren: boolean; wegpunkt?: boolean; rechts?: boolean; besucht: Set<string> } | null = null;
let klickVerbraucht = false;
const zugWerkzeug = () => (document.querySelector('input[name="werkzeug"]:checked') as HTMLInputElement | null)?.value;
function ziehMauer(feld: [number, number] | null): void {
  if (!mauerZug || !feld || mauerZug.besucht.has(`${feld}`)) return;
  mauerZug.besucht.add(`${feld}`);
  const f = entwurf.felder[feld[0]][feld[1]];
  // Löschen nimmt auch Wegpunkte weg; der Wegpunkt wird wie die Mauer gleich beim Antippen gesetzt bzw. entfernt (zuverlässig auf dem iPad)
  const aendern = mauerZug.loeschen
    ? f.mauer || f.scheiben > 0 || f.ziel || f.wegpunkt
    : mauerZug.markieren
      ? !f.mauer && f.markiert !== mauerZug.setzen
      : mauerZug.wegpunkt
        ? !f.mauer && !f.ziel && f.wegpunkt !== mauerZug.setzen
        : f.mauer !== mauerZug.setzen;
  if (aendern) bearbeite(...feld, mauerZug.rechts ? "loeschen" : undefined);
}
// R2 (Fabian 02.11.): im Spielfeld nie das Kontextmenü des Browsers; die rechte Maustaste löscht wie „Löschen“, auch beim Ziehen,
// nur nicht, solange ein Programm läuft oder pausiert oder das Spielfeld gesperrt ist. Das gewählte Werkzeug bleibt.
svg.addEventListener("contextmenu", (ev) => ev.preventDefault());
svg.addEventListener("pointerdown", (ev) => {
  if (ev.button !== 2 || ev.pointerType !== "mouse") return;
  const feld = ansicht.feldBei(ev.clientX, ev.clientY);
  if (!feld || sperreFeld.checked || timer !== undefined || lauf) return;
  mauerZug = { setzen: false, loeschen: true, markieren: false, rechts: true, besucht: new Set() };
  svg.setPointerCapture(ev.pointerId);
  ziehMauer(feld);
  ansicht.zeigeVorschau(feld, "loeschen", welt);
});
svg.addEventListener("pointerdown", (ev) => {
  if (ev.button === 2) return;
  klickVerbraucht = false;
  const feld = ansicht.feldBei(ev.clientX, ev.clientY);
  const werkzeug = zugWerkzeug();
  if (!feld || (werkzeug !== "mauer" && werkzeug !== "loeschen" && werkzeug !== "markieren" && werkzeug !== "wegpunkt") || sperreFeld.checked || ev.button !== 0) return;
  const start = entwurf.felder[feld[0]][feld[1]];
  const markieren = werkzeug === "markieren";
  const wegpunkt = werkzeug === "wegpunkt";
  mauerZug = { setzen: markieren ? !start.markiert : wegpunkt ? !start.wegpunkt : !start.mauer, loeschen: werkzeug === "loeschen", markieren, wegpunkt, besucht: new Set() };
  svg.setPointerCapture(ev.pointerId);
  ziehMauer(feld);
  vorschauAus = `${feld}`;
  ansicht.zeigeVorschau(null, "", welt);
  klickVerbraucht = true; // das erste Feld ist schon erledigt, der folgende Klick ändert nichts mehr
});
svg.addEventListener("pointermove", (ev) => {
  if (mauerZug) ziehMauer(ansicht.feldBei(ev.clientX, ev.clientY));
});
for (const ende of ["pointerup", "pointercancel"]) svg.addEventListener(ende, () => (mauerZug = null));

svg.addEventListener("click", (ev) => {
  if (klickVerbraucht) {
    klickVerbraucht = false;
    return;
  }
  const feld = ansicht.feldBei(ev.clientX, ev.clientY);
  if (feld) {
    bearbeite(...feld);
    // keine Vorschau auf dem eben bearbeiteten Feld (sie zeigte schon das nächste Zahnrad)
    vorschauAus = `${feld}`;
    ansicht.zeigeVorschau(null, "", welt);
  }
});

/** Pfeile neben „Vorrat“ stellen den Startvorrat ein (0–99). Gedrückt halten (Maus oder Finger)
 *  zählt nach kurzer Pause weiter und wird dabei schneller. */
function aendereStartvorrat(schritt: number): void {
  if (sperreFeld.checked) return;
  merkeFuerRueckgaengig(kopiereWelt(entwurf), { ...kopiereWelt(entwurf), start: { ...entwurf.start, vorrat: entwurf.start.vorrat + schritt } });
  const v = Math.max(0, Math.min(MAX_VORRAT, entwurf.start.vorrat + schritt));
  entwurf.start.vorrat = entwurf.niki.vorrat = v;
  zumAnfang();
}
for (const [id, schritt] of [["vorrat-weniger", -1], ["vorrat-mehr", 1]] as const) {
  const knopf = $<HTMLButtonElement>(id);
  let wiederholung: number | undefined;
  const halt = () => window.clearTimeout(wiederholung);
  knopf.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    try {
      knopf.setPointerCapture(e.pointerId);
    } catch {
      // ohne Zeiger-Bindung geht es auch
    }
    aendereStartvorrat(schritt);
    let anzahl = 0;
    const weiter = () => {
      aendereStartvorrat(schritt);
      anzahl++;
      wiederholung = window.setTimeout(weiter, anzahl < 8 ? 150 : 50);
    };
    wiederholung = window.setTimeout(weiter, 450);
  });
  knopf.addEventListener("contextmenu", (e) => e.preventDefault()); // kein Kontextmenü beim langen Drücken
  for (const ende of ["pointerup", "pointerleave", "pointercancel"]) knopf.addEventListener(ende, halt);
  // Tastatur (Enter/Leertaste) ohne Zeiger
  knopf.addEventListener("click", (e) => {
    if (e.detail === 0) aendereStartvorrat(schritt);
  });
}

$("ausfuehren").addEventListener("click", ausfuehren);
// Tempo-Regler zeigt seine Stufe an
const tempoFeld = $<HTMLInputElement>("tempo");
const tempoWert = $<HTMLOutputElement>("tempo-wert");
/** Retro-DOS: Textbalken „[===       ]“ vor der Zahl (per CSS nur im Kontrast sichtbar) */
const tempoBalken = () => (tempoWert.dataset.balken = `[${"=".repeat(Number(tempoFeld.value))}${" ".repeat(10 - Number(tempoFeld.value))}] `);
/** − und + am Ende der Skala ausgrauen */
const tempoGrenzen = () => {
  $<HTMLButtonElement>("tempo-weniger").disabled = Number(tempoFeld.value) <= Number(tempoFeld.min);
  $<HTMLButtonElement>("tempo-mehr").disabled = Number(tempoFeld.value) >= Number(tempoFeld.max);
};
tempoBalken();
tempoGrenzen();
starteDosText();
tempoFeld.addEventListener("input", () => {
  tempoWert.textContent = tempoFeld.value;
  tempoBalken();
  tempoGrenzen();
});
// Knöpfe − und + neben dem Regler (am iPad statt des Reglers)
for (const [id, schritt] of [["tempo-weniger", -1], ["tempo-mehr", 1]] as const)
  $(id).addEventListener("click", (e) => {
    e.preventDefault(); // nicht den Regler im Label auslösen
    tempoFeld.value = String(Math.min(10, Math.max(0, Number(tempoFeld.value) + schritt)));
    tempoFeld.dispatchEvent(new Event("input", { bubbles: true }));
    tempoFeld.dispatchEvent(new Event("change", { bubbles: true }));
  });

$("schritt").addEventListener("click", () => {
  beendeRuecksetzCountdown();
  window.clearTimeout(timer);
  timer = undefined;
  einSchritt();
  zeigeLaufzustand();
});
$("stopp").addEventListener("click", () => {
  // Nach Stopp liegt Anfang an derselben Stelle: weitere schnelle Klicks dürfen nicht „Sicher?“ und Zurücksetzen auslösen
  // (Fabian 02.12.). Anfang wirkt erst wieder, wenn die Maus den Knopf verlassen hat oder 1,5 s vergangen sind.
  const anfang = document.getElementById("anfang");
  if (anfang) {
    anfang.classList.add("nach-stopp");
    const frei = () => anfang.classList.remove("nach-stopp");
    anfang.addEventListener("pointerleave", frei, { once: true });
    window.setTimeout(frei, 1500);
  }
  const liefEtwas = timer !== undefined || lauf !== null;
  stoppe();
  if (liefEtwas) wegpunkteAus(false);
  // „Ändern“ (Fabian 02.12.): Niki springt gleich an den Anfang, Anfang bietet 5 s „Rückgängig“; die Konsole bleibt stehen
  if (!istAmAnfang() || ansicht.spurSichern() !== "[]") setzeZurueckMitRueckgaengig(true);
});
// Selbst „Zum Anfang“ drücken: beim ersten Klick nachfragen, beim zweiten zurücksetzen; danach bietet
// wird der Knopf selbst 5 Sekunden lang zu „Rückgängig“ (wie bei „Neue Welt“) und holt den Zustand
// von vorher (Niki, Münzen, Vorrat, Spur) zurück.
let nachfrageTimer: number | undefined;
let zurueckTimer: number | undefined;
let vorDemZuruecksetzen: { welt: Welt; spur: string } | null = null;
function istAmAnfang(): boolean {
  const n = welt.niki;
  const s = entwurf.start;
  if (n.x !== s.x || n.y !== s.y || n.richtung !== s.richtung || n.vorrat !== s.vorrat) return false;
  return welt.felder.every((spalte, x) => spalte.every((f, y) => f.scheiben === entwurf.felder[x][y].scheiben));
}
/** Anfang ausgegraut (Fabian 02.12.), solange Niki schon am Start steht und nichts zurückzusetzen ist */
function zeigeAnfangZustand(): void {
  const k = document.getElementById("anfang");
  if (!k) return;
  const still = !lauf && timer === undefined && ruecksetzTimer === undefined && !vorDemZuruecksetzen && nachfrageTimer === undefined;
  k.classList.toggle("am-anfang", still && istAmAnfang() && ansicht.spurSichern() === "[]");
}
function beendeNachfrage(): void {
  window.setTimeout(zeigeAnfangZustand, 0);
  window.clearTimeout(nachfrageTimer);
  nachfrageTimer = undefined;
  anfangKnopf.classList.remove("nachfragen");
  if (ruecksetzTimer === undefined && !vorDemZuruecksetzen) beschrifte(anfangKnopf, "⏮", "Anfang");
}
function beendeZurueck(): void {
  window.setTimeout(zeigeAnfangZustand, 0);
  window.clearInterval(zurueckTimer);
  if (!vorDemZuruecksetzen) return;
  vorDemZuruecksetzen = null;
  anfangKnopf.classList.remove("rueckgaengig");
  if (ruecksetzTimer === undefined) beschrifte(anfangKnopf, "⏮", "Anfang");
}
anfangKnopf.addEventListener("click", () => {
  if (anfangKnopf.classList.contains("am-anfang")) return; // Niki steht schon am Anfang
  if (anfangKnopf.classList.contains("nach-stopp")) return; // gerade erst Stopp gedrückt (Doppelklick)
  if (vorDemZuruecksetzen) {
    holeZurueck();
    return;
  }
  if (ruecksetzTimer !== undefined || istAmAnfang()) {
    beendeNachfrage();
    zumAnfang();
    return;
  }
  // R1 (Fabian 02.12.): kein „Sicher?“ mehr – Anfang setzt sofort zurück, danach 5 s „Rückgängig“
  setzeZurueckMitRueckgaengig();
});
/** Zurück an den Anfang; der Knopf Anfang bietet danach 5 s „Rückgängig“ (auch nach „Ändern“, Fabian 02.12.) */
function setzeZurueckMitRueckgaengig(konsoleBehalten = false): void {
  beendeNachfrage();
  const gesichert = { welt: kopiereWelt(welt), spur: ansicht.spurSichern() };
  zumAnfang(0, konsoleBehalten);
  vorDemZuruecksetzen = gesichert;
  let rest = 5;
  anfangKnopf.classList.add("rueckgaengig");
  beschrifte(anfangKnopf, "↶", `Rückg. (${rest})`, true);
  window.clearInterval(zurueckTimer);
  zurueckTimer = window.setInterval(() => {
    rest--;
    if (rest <= 0) beendeZurueck();
    else beschrifte(anfangKnopf, "↶", `Rückg. (${rest})`, true);
  }, 1000);
}
function holeZurueck(): void {
  const alt = vorDemZuruecksetzen;
  beendeZurueck();
  if (!alt) return;
  stoppe();
  welt = alt.welt;
  ansicht.spurWiederherstellen(alt.spur);
  ansicht.zeichne(welt, 600); // Niki fährt sichtbar an die alte Stelle zurück
  ansicht.wiederhergestellt();
  zeigeVorrat();
}

// „Neue Welt“: Niki startet unten links mit Blick nach Osten. Danach ist der Knopf 5 Sekunden lang
// orange und macht das Anlegen rückgängig.
const neuKnopf = $<HTMLButtonElement>("neu");
let rueckgaengig: { entwurf: Welt; programm: string; dateiname: string; level: string; pfad: string; sperre: boolean; info: LevelInfo | null } | null = null;
let rueckgaengigTimer: number | undefined;
let neuNachfrage: number | undefined;
function beendeNeuNachfrage(): void {
  window.clearTimeout(neuNachfrage);
  neuNachfrage = undefined;
  neuKnopf.classList.remove("nachfragen");
  if (!rueckgaengig) beschrifte(neuKnopf, "✚", "Neue Welt");
}
function beendeRueckgaengig(): void {
  window.clearInterval(rueckgaengigTimer);
  rueckgaengig = null;
  neuKnopf.classList.remove("rueckgaengig");
  beschrifte(neuKnopf, "✚", "Neue Welt");
}
/** Leere Welt: Niki unten links mit Blick nach Osten, leeres Programm. */
function neueWelt(): void {
  if (typeof beendeZeitspiel === "function") beendeZeitspiel();
  waehleWerkzeugAb();
  entwurf = leereWelt();
  entwurf.start = { x: 0, y: GROESSE - 1, richtung: 0, vorrat: 0 };
  entwurf.niki = { ...entwurf.start };
  dateiname = "welt.xml";
  aktuellesLevel = "";
  aktuellerPfad = "";
  setzeSperre(false);
  levelInfo = null;
  window.setTimeout(() => zeigeLesezeichen(), 0);
  ladeProgramm(LEERES_PROGRAMM);
  zumAnfang();
}

// Zuletzt geöffnete Welt (angemeldet): beim Öffnen und bei Änderungen merken, beim nächsten Start wieder öffnen.
let unberuehrt = true; // noch die neue Welt vom Start, ohne Änderungen
let aktuellerPfad = "";
let zuletztTimer: number | undefined;
function merkeZuletzt(): void {
  if (!konto.angemeldet()) return;
  window.clearTimeout(zuletztTimer);
  zuletztTimer = window.setTimeout(() => {
    konto.setzeZuletzt({ name: dateiname, pfad: aktuellerPfad, inhalt: schreibeWeltDatei({ programmXml: programmXml(), welt: entwurf }) });
  }, 1500);
}

neuKnopf.addEventListener("click", () => {
  if (rueckgaengig) {
    const alt = rueckgaengig;
    beendeRueckgaengig();
    entwurf = alt.entwurf;
    dateiname = alt.dateiname;
    // auch das Level selbst: Lesezeichen, Sperre und Level-Info gehören dazu
    aktuellesLevel = alt.level;
    aktuellerPfad = alt.pfad;
    levelInfo = alt.info;
    setzeSperre(alt.sperre);
    ladeProgramm(alt.programm);
    zumAnfang();
    zeigeLesezeichen();
    return;
  }
  // wie „Zum Anfang“: erst nachfragen (3 Sekunden), der zweite Klick legt die neue Welt an
  if (neuNachfrage === undefined) {
    neuKnopf.classList.add("nachfragen");
    beschrifte(neuKnopf, "✚", "Sicher?", true);
    neuKnopf.title = "Sicher? Neue Welt";
    neuKnopf.setAttribute("aria-label", "Sicher? Neue Welt");
    neuNachfrage = window.setTimeout(beendeNeuNachfrage, 3000);
    return;
  }
  beendeNeuNachfrage();
  rueckgaengig = { entwurf: kopiereWelt(entwurf), programm: programmXml(), dateiname, level: aktuellesLevel, pfad: aktuellerPfad, sperre: sperreFeld.checked, info: levelInfo };
  neueWelt();
  unberuehrt = false;
  merkeZuletzt();
  begruesse("Willkommen in deiner neuen Welt. Bau mir etwas!");
  let rest = 5;
  neuKnopf.classList.add("rueckgaengig");
  beschrifte(neuKnopf, "↶", `Rückg. (${rest})`, true);
  rueckgaengigTimer = window.setInterval(() => {
    rest--;
    if (rest <= 0) beendeRueckgaengig();
    else beschrifte(neuKnopf, "↶", `Rückg. (${rest})`, true);
  }, 1000);
});

// Kurzschrift unter den Blöcken: zeigt das Programm laufend an; Eintippen und „In Blöcke“ (oder Enter)
// ersetzt das Programm. Esc verwirft die Eingabe.
const kurzFeld = $<HTMLTextAreaElement>("kurz");
const kurzFehler = $<HTMLParagraphElement>("kurz-fehler");
const kurzSpiegel = $<HTMLDivElement>("kurz-spiegel");
const kurzSchrift = $("kurzschrift");
// Vorschläge, Klammern und Farben beim Tippen (vor den übrigen Tasten-Handlern, damit Esc zuerst die Vorschläge schließt)
richteKurzHilfeEin(kurzFeld, kurzSpiegel, () => definitionen().map((b) => (b.getFieldValue("NAME") as string).replace(/\s+/g, "_")));
let kurzGeaendert = false;
let kurzStellen = new Map<string, [number, number]>();
/** Nach Enter in der Kurzschrift: hinten ein Leerzeichen, damit gleich der nächste Befehl folgen kann */
let kurzWeiter = false;
function zeigeKurzschrift(): void {
  if (kurzGeaendert) return;
  const { text, stellen } = zuKurzschriftMitStellen(programmXml());
  const mitLeer = kurzWeiter && document.activeElement === kurzFeld && text !== "";
  kurzFeld.value = mitLeer ? `${text} ` : text;
  if (mitLeer) kurzFeld.setSelectionRange(kurzFeld.value.length, kurzFeld.value.length);
  kurzStellen = stellen;
  kurzFehler.textContent = "";
  markiereKurz(null);
}

/** Hebt im Kurzschrift-Feld den Befehl des gerade ausgeführten Blocks hervor (warnung: rot). */
function markiereKurz(blockId: string | null, warnung = false): void {
  const text = kurzFeld.value;
  const stelle = blockId && !kurzGeaendert ? kurzStellen.get(blockId) : undefined;
  const namen = new Set(definitionen().map((b) => (b.getFieldValue("NAME") as string).replace(/\s+/g, "_").toLowerCase()));
  kurzSpiegel.replaceChildren(faerbeKurz(text, namen)); // der Spiegel zeigt immer den ganzen Text, farbig wie die Blöcke
  kurzSpiegel.scrollLeft = kurzFeld.scrollLeft;
  if (!stelle) return void kurzSpiegel.dispatchEvent(new Event("neu-gezeichnet"));
  kurzSpiegel.replaceChildren();
  const [von, bis] = stelle;
  const mark = document.createElement("mark");
  if (warnung) mark.className = "warnung";
  mark.append(faerbeKurz(text.slice(von, bis), namen));
  kurzSpiegel.append(faerbeKurz(text.slice(0, von), namen), mark, faerbeKurz(text.slice(bis), namen));
  // hervorgehobenen Befehl ins Sichtfeld scrollen
  if (kurzSchrift.classList.contains("gross")) {
    const oben = mark.offsetTop - 6;
    const unten = mark.offsetTop + mark.offsetHeight + 6;
    if (oben < kurzFeld.scrollTop) kurzFeld.scrollTop = oben;
    else if (unten > kurzFeld.scrollTop + kurzFeld.clientHeight) kurzFeld.scrollTop = unten - kurzFeld.clientHeight;
    kurzSpiegel.scrollTop = kurzFeld.scrollTop;
    return void kurzSpiegel.dispatchEvent(new Event("neu-gezeichnet"));
  }
  const links = mark.offsetLeft - 12;
  const rechts = mark.offsetLeft + mark.offsetWidth + 12;
  if (links < kurzFeld.scrollLeft) kurzFeld.scrollLeft = links;
  else if (rechts > kurzFeld.scrollLeft + kurzFeld.clientWidth) kurzFeld.scrollLeft = rechts - kurzFeld.clientWidth;
  kurzSpiegel.scrollLeft = kurzFeld.scrollLeft;
  kurzSpiegel.dispatchEvent(new Event("neu-gezeichnet"));
}
function uebernimmKurzschrift(): void {
  if (timer !== undefined || lauf !== null) return; // Blöcke sind gesperrt, solange das Programm läuft
  try {
    const xml = vonKurzschrift(kurzFeld.value, definitionen().map((b) => b.getFieldValue("NAME") as string));
    stoppe();
    ladeProgramm(xml, false); // die Kurzschrift enthält die eigenen Anweisungen schon
  } catch (e) {
    if (!(e instanceof KurzschriftFehler)) throw e;
    kurzFehler.textContent = `${e.message} (Stelle ${e.position + 1})`;
    kurzFeld.focus();
    kurzFeld.setSelectionRange(e.position, Math.min(kurzFeld.value.length, e.position + 1));
  }
}
workspace.addChangeListener((e) => {
  if (!e.isUiEvent) zeigeKurzschrift();
});
kurzFeld.addEventListener("scroll", () => {
  kurzSpiegel.scrollLeft = kurzFeld.scrollLeft;
  kurzSpiegel.scrollTop = kurzFeld.scrollTop;
});
kurzFeld.addEventListener("input", () => {
  // Zeilenumbrüche (z. B. eingefügter Text) werden zu Leerzeichen, die Kurzschrift ist eine Zeile
  if (/[\r\n]/.test(kurzFeld.value)) {
    const pos = kurzFeld.selectionStart;
    kurzFeld.value = kurzFeld.value.replace(/\r?\n|\r/g, " ");
    kurzFeld.setSelectionRange(pos, pos);
  }
  kurzGeaendert = true;
  markiereKurz(null);
  kurzFehler.textContent = "";
});
// Steht der Cursor in der Kurzschrift auf einem Befehl, wird er dort und als Block hervorgehoben
// (nur solange die Kurzschrift zu den Blöcken passt und kein Programm läuft).
let cursorBlock: string | null = null;
function zeigeBefehlAmCursor(): void {
  if (lauf || timer !== undefined) return;
  let gefunden: string | null = null;
  if (!kurzGeaendert && document.activeElement === kurzFeld) {
    const pos = kurzFeld.selectionStart ?? 0;
    let laenge = Infinity;
    // der kleinste Bereich, der den Cursor enthält (der innerste Befehl)
    for (const [id, [von, bis]] of kurzStellen) {
      if (pos >= von && pos <= bis && bis - von < laenge) {
        gefunden = id;
        laenge = bis - von;
      }
    }
  }
  if (gefunden === cursorBlock) return;
  cursorBlock = gefunden;
  markiereKurz(gefunden);
  workspace.highlightBlock(gefunden);
  const block = gefunden ? workspace.getBlockById(gefunden) : null;
  if (block) workspace.scrollBoundsIntoView((block as Blockly.BlockSvg).getBoundingRectangle());
}
for (const ereignis of ["keyup", "click", "focus", "select"]) kurzFeld.addEventListener(ereignis, zeigeBefehlAmCursor);
// Wählt man einen Block aus, wird seine Stelle in der Kurzschrift markiert
workspace.addChangeListener((e) => {
  if (e.type !== Blockly.Events.SELECTED || lauf || timer !== undefined) return;
  const id = (e as Blockly.Events.Selected).newElementId ?? null;
  if (document.activeElement === kurzFeld) return; // dort entscheidet der Cursor
  markiereKurz(id && kurzStellen.has(id) ? id : null);
});
document.addEventListener("selectionchange", () => document.activeElement === kurzFeld && zeigeBefehlAmCursor());
kurzFeld.addEventListener("blur", () => {
  if (kurzWeiter) {
    kurzWeiter = false;
    if (!kurzGeaendert && kurzFeld.value.endsWith(" ")) {
      kurzFeld.value = kurzFeld.value.trimEnd();
      markiereKurz(null);
    }
  }
  if (lauf || timer !== undefined || !cursorBlock) return;
  cursorBlock = null;
  markiereKurz(null);
  workspace.highlightBlock(null);
});
kurzFeld.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) {
    // Enter baut die Blöcke, hängt ein Leerzeichen an und wartet auf den nächsten Befehl (der Cursor bleibt im Feld)
    e.preventDefault();
    kurzWeiter = true;
    uebernimmKurzschrift();
    if (kurzFehler.textContent) kurzWeiter = false;
  }
  if (e.key === "Escape") {
    kurzGeaendert = false;
    zeigeKurzschrift();
  }
});
$("kurz-umwandeln").addEventListener("click", uebernimmKurzschrift);

// „Öffnen“ ist ein kleines Menü: mitgelieferte Level oder eine Datei vom Rechner.
const oeffnenKnopf = $<HTMLButtonElement>("oeffnen");
const oeffnenMenue = $<HTMLDivElement>("oeffnen-menue");
function zeigeMenue(offen: boolean): void {
  oeffnenMenue.hidden = !offen;
  oeffnenKnopf.setAttribute("aria-expanded", String(offen));
}
oeffnenKnopf.addEventListener("click", (e) => {
  e.stopPropagation();
  const auf = oeffnenMenue.hidden;
  if (auf) meldeMenueAuf("oeffnen");
  zeigeMenue(auf);
});
document.addEventListener("menue-auf", (e) => (e as CustomEvent).detail !== "oeffnen" && zeigeMenue(false));
document.addEventListener("click", () => zeigeMenue(false));
document.addEventListener("keydown", (e) => e.key === "Escape" && zeigeMenue(false));
$("oeffnen-rechner").addEventListener("click", () => $("datei").click());
$("oeffnen-level").addEventListener("click", () => void zeigeLevelwahl((text, name, pfad) => oeffneWelt(text, name, pfad)));
const levelDialog = $<HTMLDialogElement>("levelwahl");
levelDialog.querySelector(".schliessen")!.addEventListener("click", () => levelDialog.close());
levelDialog.addEventListener("click", (e) => e.target === levelDialog && levelDialog.close());
$<HTMLInputElement>("datei").addEventListener("change", async (ev) => {
  const input = ev.target as HTMLInputElement;
  const datei = input.files?.[0];
  input.value = "";
  if (!datei) return;
  const text = await datei.text();
  // Erst prüfen, ob es wirklich eine Welt ist, und bei anderen Niki-Dateien sagen, wie sie geladen werden.
  const art = erkenneDatei(text);
  if (art.art === "anweisungen") {
    melde(`„${datei.name}“ enthält eigene Anweisungen, aber keine Welt. Lade sie über Öffnen → „Anweisungen aus Datei laden …“.`, "fehler");
    return;
  }
  if (art.art === "programm") return melde(`„${datei.name}“ enthält nur ein Programm ohne Welt und kann nicht als Welt geöffnet werden.`, "fehler");
  if (art.art === "unbekannt") return melde(`„${datei.name}“ ist keine Niki-Welt. ${art.grund}`, "fehler");
  oeffneWelt(text, datei.name);
});
$("oeffnen-anweisungen").addEventListener("click", () => anweisungenDatei.click());

/** Lesbarer Levelname aus dem Dateinamen, z. B. „Die-Mauer.xml“ → „Die Mauer“. */
function levelName(datei: string): string {
  return datei
    .replace(/.xml$/i, "")
    .replace(/^A_(\d+)_/, "A$1 ")
    .replace(/^niki(\d+)$/i, "Niki $1")
    .replace(/Loesung/g, "Lösung")
    .replace(/Muell/g, "Müll")
    .replace(/Gaenge/g, "Gänge")
    .replace(/Fundstuecke/g, "Fundstücke")
    .replace(/Vorratsammeln/g, "Vorrat sammeln")
    .replace(/[_-]+/g, " ")
    .replace(/^Lange Schatzkammer$/, "Lange Schatzkammer");
}

const GRUESSE = [
  "Hallo! Ich bin Niki.",
  "Hi, schön dass du da bist!",
  "Hallo! Niki ist bereit.",
  "Hallo! Schön, dich zu sehen.",
  "Hey, da bist du ja!",
  "Hallo! Meine Räder sind startklar.",
  "Hi! Ich bin bereit für neue Aufgaben.",
  "Hallo! Zeig mir, was ich tun soll.",
  "Piep piep! Niki ist wach.",
  "Hallo! Heute programmieren wir zusammen.",
  "Hi! Ich warte auf dein Programm.",
  "Guten Tag! Niki meldet sich zum Dienst.",
  "Hallo! Lass uns knobeln.",
];

/** heutiges Datum als Schlüssel, z. B. „2026-10-24“ */
function heute(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}
/** Niki begrüßt den Spieler: er winkt, ein kurzer Ton, und ein Gruß erscheint in der Konsole.
 *  Ruhigere Konsole (Fabian 24.10.2026): jeder Tipp nur einmal pro Gerät, höchstens einer am Tag, keine Tipps ab Rang
 *  Schrauber; der Gruß („Hallo! …“) nur beim ersten Öffnen am Tag, danach steht nur der Text. */
/** Begrüßung in der Konsole; zeilen: weitere Zeilen unter der fetten Kopfzeile (K2-Start-Karte) */
function begruesse(text: string, zeilen: string[] = []): void {
  ansicht.winken();
  tonHallo();
  const tag = heute();
  // Der Tipp zuerst, damit die Begrüßung (neueste Meldung) oben steht.
  if (freigabe().tipps === "an" && lies("niki.tipp.tag") !== tag) {
    const { gold, silber } = konto.baender();
    let gezeigt: string[] = [];
    try {
      gezeigt = JSON.parse(lies("niki.tipps.gezeigt") ?? "[]") as string[];
    } catch {
      // kaputter Eintrag: von vorn
    }
    const offen = TIPPS.filter((t) => (freigabe().kurzschrift === "an" || !/Kurzschrift/.test(t)) && !gezeigt.includes(t));
    if (rang(gold, silber).stufe === 0 && offen.length) {
      const neu = offen[Math.floor(Math.random() * offen.length)];
      merke("niki.tipps.gezeigt", JSON.stringify([...gezeigt, neu]));
      merke("niki.tipp.tag", tag);
      const tipp = melde(neu, "tipp");
      window.setTimeout(() => {
        tipp.classList.add("verblassen");
        window.setTimeout(() => tipp.remove(), 600);
      }, 8000);
    }
  }
  const gruss = lies("niki.gruss.tag") !== tag;
  if (gruss) merke("niki.gruss.tag", tag);
  const kopf = gruss ? `${GRUESSE[Math.floor(Math.random() * GRUESSE.length)]} ${text}` : text;
  melde(zeilen.length ? [`**${kopf}**`, ...zeilen].join("\n") : kopf, "begruessung");
}

const TIPPS_ALLE = [
  "Tipp: Mit dem Werkzeug „Niki“ setzt du Niki auf ein anderes Feld. Ein Klick auf ihn dreht ihn.",
  "Tipp: Unten im Feld „Kurzschrift“ kannst du Programme auch eintippen, z. B. wh 3 [gv].",
  "Tipp: Gibt es Wegpunkte, wird das Ziel erst grün, wenn Niki über alle gefahren ist.",
  "Tipp: Mit dem gelben Lesezeichen „Merken“ hebst du dir ein Level auf. In der Levelauswahl kannst du danach filtern.",
];
// Tipps mit Tastenkürzeln nur, wenn es eine Tastatur gibt (nicht auf dem iPad ohne Tastatur)
const TIPPS_TASTEN = [
  "Tipp: Mit W, A, D und S steuerst du Niki, E nimmt ein Zahnrad auf, Q legt eines ab.",
  "Tipp: Strg+Z macht bei den Blöcken den letzten Schritt rückgängig, Strg+Y wiederholt ihn.",
  "Tipp: In der Kurzschrift übernimmt Enter den Text in Blöcke, Strg+Enter startet das Programm gleich.",
  "Tipp: Esc stoppt ein laufendes Programm, Alt+Z bringt Niki zum Anfang.",
  "Tipp: Alle Tastenkürzel stehen unter Einstellungen → Info.",
];
const TIPPS = matchMedia("(pointer: coarse)").matches && !matchMedia("(any-pointer: fine)").matches ? TIPPS_ALLE : [...TIPPS_ALLE, ...TIPPS_TASTEN];

/** Lädt eine Welt-Datei im Original-Format samt Programm. */
/** pfad: Pfad des mitgelieferten Levels (für Sperre und Level-Infos); fehlt bei Dateien vom Rechner. */
let aktuellesLevel = "";
/** Fehlversuche im gerade offenen Level (Z2), nur im Speicher */
let fehlversuche = 0;
let fehlLevel = "";
function oeffneWelt(text: string, name: string, pfad = ""): void {
  beendeZeitspiel();
  waehleWerkzeugAb(); // neues Level: kein Werkzeug ausgewählt
  aktuellesLevel = pfad || name;
  aktuellerPfad = pfad;
  fehlversuche = 0; // Z2: Versuche zählen je geöffnetem Level neu
  fehlLevel = aktuellesLevel;
  if (pfad) void merkeLevel(pfad); // L2: Level und Ordner für die Auswahl merken
  unberuehrt = false;
  window.setTimeout(merkeZuletzt, 0);
  setzeSperre(VORGEGEBEN.test(pfad)); // AB-Level, Labyrinth und Knobeln sind gesperrt (Fabian 17.12.), eigene Welten und Beispiele nicht
  levelInfo = null;
  const infoGeladen = pfad ? ladeLevelInfo(pfad).then((info) => (levelInfo = info)) : Promise.resolve(null);
  try {
    const { programmXml, welt: geladen } = leseWeltDatei(text);
    // Geöffnet wird im Startzustand der Welt.
    geladen.niki = { ...geladen.start };
    // Es gibt nur ein Ziel; hat eine Datei mehrere, bleibt das erste (von links oben gezählt).
    let ziele = 0;
    let muenzenAufZiel = 0;
    let wegpunkteWeg = 0;
    for (let zy = 0; zy < geladen.felder.length; zy++) {
      for (let zx = 0; zx < geladen.felder.length; zx++) {
        const z = geladen.felder[zx][zy];
        if (z.ziel && ++ziele > 1) z.ziel = false;
        if (z.wegpunkt && (z.ziel || z.mauer)) {
          z.wegpunkt = false;
          wegpunkteWeg++;
        }
        if (z.ziel && z.scheiben > 0) {
          muenzenAufZiel += z.scheiben;
          z.scheiben = 0;
        }
      }
    }
    entwurf = geladen;
    dateiname = name;
    ladeProgramm(programmXml);
    zumAnfang();
    if (muenzenAufZiel > 0) melde(`Auf dem Ziel lag${muenzenAufZiel === 1 ? " 1 Zahnrad" : `en ${muenzenAufZiel} Zahnräder`}. Das Ziel ist nur Ziel, ${muenzenAufZiel === 1 ? "es wurde" : "sie wurden"} entfernt.`, "fehler");
    if (ziele > 1) melde(`Die Datei hatte ${ziele} Ziele. Es gibt nur ein Ziel, das erste (oben links) bleibt.`, "fehler");
    if (wegpunkteWeg) melde(`${wegpunkteWeg === 1 ? "Ein Wegpunkt lag" : `${wegpunkteWeg} Wegpunkte lagen`} auf dem Ziel oder einer Mauer und ${wegpunkteWeg === 1 ? "wurde" : "wurden"} entfernt.`, "fehler");
    window.setTimeout(() => zeigeLesezeichen(), 0);
    // K2 (Fabian 02.11.): eine Start-Karte mit Gruß, Ziel und Gold-Grenze (wartet auf Level-Infos und Gold-Grenzen)
    const level = aktuellesLevel;
    void Promise.all([infoGeladen, goldGeladen, ladeGruppen().catch(() => [])]).then(([info, , gruppen]) => {
      if (aktuellesLevel !== level) return; // inzwischen ein anderes Level geöffnet
      // Name wie in der Levelauswahl (index.json, mit Umlauten), sonst aus dem Dateinamen
      const titel = gruppen.flatMap((g) => g.levels).find((l) => l.pfad === level)?.titel;
      begruesse(`„${titel ?? levelName(name)}“ geöffnet.`, startZeilen(info));
      if (istIpad()) autoKonsole(10);
      else if (info) weiseAufKonsoleHin();
    });
  } catch (e) {
    melde(`Datei kann nicht geöffnet werden: ${(e as Error).message}`, "fehler");
  }
}

function herunterladen(): void {
  const text = schreibeWeltDatei({ programmXml: programmXml(), welt: entwurf });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/xml" }));
  a.download = dateiname;
  a.click();
  URL.revokeObjectURL(a.href);
}

ladeProgramm(LEERES_PROGRAMM);
zumAnfang();

// Passiert eine Minute lang nichts, legt sich Niki schlafen (ohne Ton); jede Aktion weckt ihn.
const SCHLAF_NACH_MS = 60_000;
let letzteAktivitaet = Date.now();
let schlaeft = false;
function aktiv(): void {
  letzteAktivitaet = Date.now();
  if (schlaeft) {
    schlaeft = false;
    ansicht.schlafen(false, welt);
  }
}
for (const ereignis of ["pointerdown", "keydown", "wheel"]) document.addEventListener(ereignis, aktiv, { capture: true, passive: true });
// Safari auf dem iPad zählt erst touchend bzw. click als Geste, die Töne freigeben darf.
for (const ereignis of ["pointerdown", "touchend", "click", "keydown"]) document.addEventListener(ereignis, entsperreToene, { capture: true, passive: true });
workspace.addChangeListener((e) => {
  if (!e.isUiEvent) aktiv();
});
window.setInterval(() => {
  if (timer !== undefined) letzteAktivitaet = Date.now(); // ein laufendes Programm zählt als Aktivität
  if (!schlaeft && Date.now() - letzteAktivitaet >= SCHLAF_NACH_MS) {
    schlaeft = true;
    ansicht.schlafen(true, welt);
  }
}, 2000);
if (import.meta.env.DEV) Object.assign(window, { nikiSchlaf: () => ({ schlaeft, untaetig: Date.now() - letzteAktivitaet, timer }) });

// Zum Start immer das Beispiel-Level mit fertiger Lösung laden.
// Start: immer mit einer neuen Welt. Ist noch jemand angemeldet, öffnet kontoUi die zuletzt geöffnete Welt.
neueWelt();
begruesse("Willkommen in deiner neuen Welt. Bau mir etwas!");

// Bildschirmtastatur (iPad): Offene Dialoge rücken in den sichtbaren Bereich über der Tastatur.
const ansichtFenster = window.visualViewport;
function ueberTastatur(): void {
  if (!ansichtFenster) return;
  const tastatur = window.innerHeight - ansichtFenster.height > 120; // Tastatur offen
  for (const d of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) {
    if (tastatur) {
      d.style.margin = `${ansichtFenster.offsetTop + 12}px auto auto`;
      d.style.maxHeight = `${ansichtFenster.height - 24}px`;
    } else {
      d.style.margin = "";
      d.style.maxHeight = "";
    }
  }
  // das Eingabefeld selbst im Blick behalten
  if (tastatur && document.activeElement instanceof HTMLInputElement) document.activeElement.scrollIntoView({ block: "nearest" });
}
ansichtFenster?.addEventListener("resize", ueberTastatur);
ansichtFenster?.addEventListener("scroll", ueberTastatur);
document.addEventListener("focusin", () => window.setTimeout(ueberTastatur, 300));

// Statistik: aktive Zeit zählt nur, wenn die Seite sichtbar ist und in den letzten 2 Minuten etwas passiert ist.
window.setInterval(() => {
  // solange Niki schläft, zählt die Zeit nicht
  if (document.visibilityState === "visible" && !schlaeft && Date.now() - letzteAktivitaet < 120_000) konto.zaehle("sekunden", 15);
}, 15_000);

richteKontoEin({
  melde,
  begruesse: (text) => {
    ansicht.winken();
    tonHallo();
    melde(text, "begruessung");
  },
  oeffneWelt: (text, name) => oeffneWelt(text, name),
  aktuellerStand: () => ({ text: schreibeWeltDatei({ programmXml: programmXml(), welt: entwurf }), name: dateiname }),
  herunterladen,
  gespeichertAls: (name) => {
    // ohne Zeichen, die in Dateinamen nicht gehen
    dateiname = `${name.replace(/[\\/:*?"<>|]/g, "").trim() || "welt"}.xml`;
    merkeZuletzt();
  },
  anzahlAnweisungen: () => definitionen().length,
  sichereAnweisungen,
  anweisungenXml,
  ladeAnweisungen,
  tauscheAnweisungen,
  schliesseEinstellungen: () => zeigeEinstellungen(false),
  figurFarben: () => {
    const f = FIGUREN[Number(lies("niki-figur") ?? 0)] ?? FIGUREN[0];
    return [f.c0, f.c1, f.linie];
  },
  istUnberuehrt: () => unberuehrt,
  oeffneZuletzt: async (z) => {
    let inhalt = z.inhalt;
    // eingebautes Level: die Welt frisch aus der Datei (sie kann sich geändert haben), nur das Programm aus dem gespeicherten Stand
    if (z.pfad) {
      try {
        const { welt: frisch } = leseWeltDatei(await ladeLevelText(z.pfad));
        inhalt = schreibeWeltDatei({ programmXml: leseWeltDatei(z.inhalt).programmXml, welt: frisch });
      } catch {
        /* Datei nicht erreichbar: gespeicherter Stand */
      }
    }
    oeffneWelt(inhalt, z.name, z.pfad);
    melde(`Deine zuletzt geöffnete Welt „${z.name}“ ist wieder da.`, "info");
  },
  zeigeDatenschutz: () => {
    infoDialog.showModal();
    $("datenschutz").scrollIntoView({ block: "start" });
  },
});

// Freigaben aus der Werkstatt: Stoppuhr, Kurzschrift und Tipps richten sich danach
document.addEventListener("niki-freigaben", () => {
  zeigeStoppuhr();
  $("sichern-online").hidden = freigabe().hochladen === "aus";
  if (freigabe().zeitspiel === "aus" && zeitspiel) beendeZeitspiel();
  const ohneKurz = freigabe().kurzschrift === "aus";
  if (ohneKurz !== document.body.classList.contains("ohne-kurzschrift")) {
    document.body.classList.toggle("ohne-kurzschrift", ohneKurz);
    Blockly.svgResize(workspace);
  }
  if (freigabe().tipps === "aus") for (const li of konsole.querySelectorAll("li.tipp")) li.remove();
});
void ladeFreigaben();
richteEingabePruefungEin();
// Namen eigener Anweisungen (aus Blöcken oder Kurzschrift) gehen durch dieselbe Eingabeprüfung
workspace.addChangeListener((e) => {
  const ids: string[] =
    e.type === Blockly.Events.BLOCK_CREATE ? ((e as Blockly.Events.BlockCreate).ids ?? []) : e.type === Blockly.Events.BLOCK_CHANGE && (e as Blockly.Events.BlockChange).name === "NAME" ? [(e as Blockly.Events.BlockChange).blockId ?? ""] : [];
  for (const id of ids) {
    const b = workspace.getBlockById(id);
    if (b?.type !== "procedures_defnoreturn") continue;
    const name = String(b.getFieldValue("NAME") ?? "");
    void pruefeText(name).then((neu) => {
      if (neu !== name && b.getFieldValue("NAME") === name) b.setFieldValue(anweisungsName(neu) || neu, "NAME");
    });
  }
});

// Tastenkürzel: Alt+K Kurzschrift, Alt+L Steuerung ein/aus (auch beim Tippen; e.code, weil Alt/Wahltaste Sonderzeichen erzeugt)
document.addEventListener("keydown", (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
  if (e.code === "KeyK") {
    e.preventDefault();
    if (freigabe().kurzschrift === "an") document.dispatchEvent(new Event("niki-kurzschrift-umschalten"));
  } else if (e.code === "KeyL") {
    e.preventDefault();
    $("steuer-lasche").click();
  }
});

// Tastenkürzel (Fabian 24.10.): Strg/⌘+Enter Ausführen (auch aus der Kurzschrift), Esc Stopp, Alt/⌥+Z Zum Anfang.
// In der Erfassungsphase, damit Esc ein offenes Menü oder Fenster zuerst nur schließt (die schließen sich danach selbst).
document.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  const ziel = e.target as HTMLElement | null;
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !e.altKey) {
    if (ziel?.closest("dialog, .blocklyWidgetDiv")) return;
    e.preventDefault();
    if (document.activeElement === kurzFeld && kurzGeaendert) {
      uebernimmKurzschrift();
      if (kurzFehler.textContent) return;
    }
    $("ausfuehren").click();
  } else if (e.key === "Escape" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (timer === undefined && !lauf) return;
    const offen = document.querySelector("dialog[open], .zeit-fenster, #kurz-spiegel .k-geist, #oeffnen-menue:not([hidden]), #sichern-menue:not([hidden]), .einstellungen-liste:not([hidden])");
    if (offen || Blockly.WidgetDiv.isVisible() || Blockly.DropDownDiv.isVisible()) return;
    $("stopp").click();
  } else if (e.altKey && e.code === "KeyZ" && !e.ctrlKey && !e.metaKey) {
    e.preventDefault(); // sonst tippt die Wahltaste ein Sonderzeichen
    (document.getElementById("bau-anfang") ?? $("anfang")).click();
  }
}, true);

// ---------- iPad: Seiten-Zoom aus, langer Druck, Schwung ----------
// Safari am iPad stellt sonst eine alte Scroll-Lage wieder her; dann liegt die Menüleiste unter der Adressleiste
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
window.addEventListener("load", () => window.scrollTo(0, 0));
// Safari zoomt trotz Viewport-Angabe mit zwei Fingern; das löst ungewollte Auswahlen aus. Der Zoom im Programmbereich bleibt (Blockly).
for (const art of ["gesturestart", "gesturechange"]) document.addEventListener(art, (e) => e.preventDefault(), { passive: false } as AddEventListenerOptions);
document.addEventListener(
  "touchmove",
  (e) => {
    if (e.touches.length > 1 && !(e.target as Element).closest?.(".blocklySvg")) e.preventDefault();
  },
  { passive: false },
);

// Langer Druck auf Block oder Programmfläche: dasselbe Menü wie beim Rechtsklick
langerDruck($("programm"), {
  passt: (ziel) => !!ziel.closest(".blocklyMainBackground") || !!blockAn(ziel),
  aktion: (e, ziel) => {
    (Blockly as unknown as { Touch?: { longStop?: () => void } }).Touch?.longStop?.();
    const block = blockAn(ziel);
    if (block) block.showContextMenu(e);
    else workspace.showContextMenu(e);
  },
  klickSchlucken: false,
});
function blockAn(ziel: Element): Blockly.BlockSvg | null {
  const id = ziel.closest("[data-id]")?.getAttribute("data-id");
  return id ? (workspace.getBlockById(id) as Blockly.BlockSvg | null) : null;
}

// Kopfleiste: langer Druck zeigt den Namen (auf dem iPad stehen dort nur Symbole)
const knopfName = (el: Element) => (el.getAttribute("title") || el.getAttribute("aria-label") || el.textContent || "").trim();
for (const el of document.querySelectorAll("header button, header label, #bau-rechts button")) langerDruck(el, { aktion: () => zeigeBlase(el, knopfName(el)) });
// Werkzeug-Kacheln: kurze Erklärung
for (const el of document.querySelectorAll(".werkzeuge label")) langerDruck(el, { aktion: () => zeigeBlase(el, knopfName(el)) });
// Kategorien links: voller Name statt Kurzname
{
  const toolbox = document.querySelector(".blocklyToolbox");
  if (toolbox)
    langerDruck(toolbox, {
      passt: (ziel) => !!ziel.closest(".blocklyToolboxCategory"),
      aktion: (_e, ziel) => {
        const kat = ziel.closest(".blocklyToolboxCategory")!;
        zeigeBlase(kat, kat.querySelector(".blocklyToolboxCategoryLabel")?.textContent?.trim() ?? "");
      },
    });
}

// Spielfeld: langer Druck auf ein Feld öffnet ein kleines Menü zum Setzen, ohne das Werkzeug zu wechseln
function mitWerkzeug(wert: string, x: number, y: number): void {
  const vorher = document.querySelector<HTMLInputElement>('input[name="werkzeug"]:checked');
  const feld = document.querySelector<HTMLInputElement>(`input[name="werkzeug"][value="${wert}"]`);
  if (!feld) return;
  feld.checked = true;
  try {
    bearbeite(x, y);
  } finally {
    feld.checked = false;
    if (vorher) vorher.checked = true;
  }
}
langerDruck(svg, {
  passt: (_z, e) => !sperreFeld.checked && !!ansicht.feldBei(e.clientX, e.clientY) && !["mauer", "loeschen", "markieren", "wegpunkt"].includes(zugWerkzeug() ?? ""),
  aktion: (e) => {
    const feld = ansicht.feldBei(e.clientX, e.clientY);
    if (!feld) return false;
    const [x, y] = feld;
    const dunkel = document.documentElement.dataset.thema === "dunkel";
    const figur = Number(lies("niki-figur") ?? 0) || 0;
    const f = entwurf.felder[x][y];
    const eintrag = (wert: string, text: string) => ({ html: pixelSymbol(WERKZEUG_SYMBOL[wert] ?? "", dunkel, figur, 20), text, aktion: () => mitWerkzeug(wert, x, y) });
    const liste = [
      eintrag("mauer", f.mauer ? "Mauer weg" : "Mauer"),
      eintrag("scheibe", "Zahnrad dazu"),
      eintrag("ziel", f.ziel ? "Ziel weg" : "Ziel"),
      eintrag("markieren", f.markiert ? "Markierung weg" : "Markieren"),
      ...(f.ziel ? [] : [eintrag("wegpunkt", f.wegpunkt ? "Wegpunkt weg" : "Wegpunkt")]),
      eintrag("niki", `${(FIGUREN[figur] ?? FIGUREN[0]).name} hierher`),
    ];
    if (f.scheiben > 0 || f.mauer || f.ziel || f.wegpunkt) liste.push(eintrag("loeschen", f.scheiben > 0 ? "Ein Zahnrad weg" : "Löschen"));
    zeigeDruckMenue(e.clientX, e.clientY, liste);
  },
});

// Steuerung: „vor“ gedrückt halten, dann läuft Niki weiter (nicht im Spiel gegen die Zeit)
for (const knopf of document.querySelectorAll<HTMLButtonElement>(".d-vorwaerts")) {
  let lauf: number | undefined;
  const halt = () => {
    window.clearTimeout(lauf);
    lauf = undefined;
  };
  langerDruck(knopf, {
    ring: false,
    aktion: () => {
      if (zeitspiel) return false;
      const takt = Math.max(90, 380 - Number($<HTMLInputElement>("tempo").value) * 28);
      const weiter = () => {
        const vorher = `${welt.niki.x},${welt.niki.y}`;
        direkt("vorwaerts");
        if (`${welt.niki.x},${welt.niki.y}` === vorher) return halt(); // Mauer oder Rand
        lauf = window.setTimeout(weiter, takt);
      };
      weiter();
    },
  });
  for (const ende of ["pointerup", "pointercancel", "pointerleave"]) knopf.addEventListener(ende, halt);
}

// Schwung: Blockauswahl und Programmfläche laufen nach dem Wischen aus
{
  type Rollbar = { scrollX: number; scrollY: number; scroll(x: number, y: number): void };
  const rolle = (ws: Rollbar | null | undefined) => (dx: number, dy: number) => {
    if (!ws) return false;
    const [x, y] = [ws.scrollX, ws.scrollY];
    ws.scroll(x + dx, y + dy);
    return Math.abs(ws.scrollX - x) + Math.abs(ws.scrollY - y) > 0.1;
  };
  const flyoutWs = () => workspace.getFlyout()?.getWorkspace() as unknown as Rollbar | undefined;
  const flyoutEl = document.querySelector(".blocklyFlyout");
  if (flyoutEl) schwung(flyoutEl, (dx, dy) => rolle(flyoutWs())(dx, dy), { nurSenkrecht: true });
  // Programmfläche: nur beim Wischen auf der leeren Fläche, nicht beim Ziehen eines Blocks
  schwung(document.querySelector("#programm .blocklySvg")!, (dx, dy) => rolle(workspace as unknown as Rollbar)(dx, dy), {
    darf: (e) => !!(e.target as Element).closest(".blocklyMainBackground"),
  });
}

// Umbenannte Beispiel-Level: Bestzeiten und Lesezeichen auf die neuen Namen übertragen (ohne Anmeldung sofort, sonst nach dem Anmelden)
konto.zieheLevelUm();

/** Knopfreihe über dem Spielfeld genau so breit wie der sichtbare rote Rahmen (Fabian 11.11.) */
function passeLeisteAnRahmen(): void {
  const svg = document.querySelector<SVGSVGElement>("#weltbereich .welt-huelle svg");
  const rahmen = svg?.querySelector(".rahmen");
  const leiste = document.querySelector<HTMLElement>("#weltbereich .spielfeldleiste");
  if (!svg || !rahmen || !leiste) return;
  const a = svg.getBoundingClientRect();
  const b = rahmen.getBoundingClientRect();
  if (!a.width || !b.width) return;
  leiste.style.setProperty("--rahmen-links", `${Math.max(0, Math.round(b.left - a.left))}px`);
  leiste.style.setProperty("--rahmen-rechts", `${Math.max(0, Math.round(a.right - b.right))}px`);
}
{
  const huelle = document.querySelector("#weltbereich .welt-huelle");
  if (huelle) new ResizeObserver(() => { window.setTimeout(passeLeisteAnRahmen, 30); window.setTimeout(passeLeisteAnRahmen, 300); }).observe(huelle);
  window.setTimeout(passeLeisteAnRahmen, 500);
  window.addEventListener("resize", () => window.setTimeout(passeLeisteAnRahmen, 60));
}

// Spielfeld-Knöpfe erst zeigen, wenn Bilder, Schrift und Breiten fertig sind; vorher springen sie eine Sekunde (Fabian 03.12.)
{
  // E3/L1 (Fabian 03.12.): dann blendet die ganze Seite ein, das Lade-Zahnrad verschwindet
  const fertig = () => {
    const h = document.documentElement;
    if (h.classList.contains("leiste-bereit")) return;
    h.classList.add("leiste-bereit", "lade-ende");
    h.classList.remove("laedt");
    window.setTimeout(() => {
      document.getElementById("lade-platz")?.remove();
      h.classList.remove("lade-ende");
    }, 400);
  };
  window.setTimeout(fertig, 2500);
  void (document.fonts?.ready ?? Promise.resolve()).then(() => {
    zeichneWerkzeugSymbole();
    passeLeistenAn();
    requestAnimationFrame(() => requestAnimationFrame(fertig));
  });
}
