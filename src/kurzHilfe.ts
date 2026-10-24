// Hilfen beim Tippen der Kurzschrift (Fabian 24.10.2026, Ideen 1, 2 und 6):
//  1 Vorschlag zum aktuellen Wort blass hinter dem Cursor (G1: Tab übernimmt, Pfeile blättern, Esc blendet aus)
//  2 Klammern schließen sich selbst; nach „wh 4“, „whs (…)“ und „falls (…)“ folgt mit der Leertaste gleich „[]“
//  6 Farben der Befehle im Spiegel über dem Eingabefeld (wie die Kategorien der Blöcke)

import { wortArt } from "./kurzschrift";

/** Text als farbige Teile für den Spiegel: Wörter nach Art, Klammern grau, alles andere unverändert.
 *  namen: eigene Anweisungen (klein geschrieben); unbekannte Wörter bleiben ohne Farbe, der Name nach „befehl“ wird lila. */
export function faerbeKurz(text: string, namen: Set<string> = new Set()): DocumentFragment {
  const teile = document.createDocumentFragment();
  let nachBefehl = false;
  for (const [stueck] of text.matchAll(/[A-Za-zÄÖÜäöüß_]+\??|[[\]()]+|[^A-Za-zÄÖÜäöüß_[\]()]+/g)) {
    if (/^[[\]()]/.test(stueck)) teile.append(Object.assign(document.createElement("span"), { className: "k-klammer", textContent: stueck }));
    else if (/^[A-Za-zÄÖÜäöüß_]/.test(stueck)) {
      const art = wortArt(stueck);
      const klein = stueck.toLowerCase();
      const bekannt = art !== "eigene" || klein === "befehl" || klein === "anweisung" || nachBefehl || namen.has(klein);
      teile.append(bekannt ? Object.assign(document.createElement("span"), { className: `k-${art}`, textContent: stueck }) : stueck);
      nachBefehl = klein === "befehl" || klein === "anweisung";
    } else teile.append(stueck);
  }
  return teile;
}

type Vorschlag = { zeige: string; einfuegen: string; cursor: number; bedeutung: string };
/** Alle Kürzel mit Vorlage; cursor: Stelle im eingefügten Text, an der der Cursor danach steht */
const KUERZEL: Vorschlag[] = [
  ["gv", "gehe vor"], ["dl", "drehe links"], ["dr", "drehe rechts"], ["na", "nimm auf"], ["lg", "lege ab"],
  ["vf?", "vorne frei"], ["lf?", "links frei"], ["rf?", "rechts frei"], ["fb?", "Feld belegt"], ["hv?", "hat Vorrat"], ["ze?", "Ziel erreicht"],
  ["nicht", "nicht …"], ["und", "… und …"], ["oder", "… oder …"],
].map(([k, b]) => ({ zeige: k, einfuegen: `${k} `, cursor: k.length + 1, bedeutung: b }));
KUERZEL.splice(5, 0,
  { zeige: "wh 4 [ ]", einfuegen: "wh 4 []", cursor: 6, bedeutung: "Zählschleife" },
  { zeige: "whs ( ) [ ]", einfuegen: "whs () []", cursor: 5, bedeutung: "Wiederholschleife" },
  { zeige: "falls ( ) [ ]", einfuegen: "falls () []", cursor: 7, bedeutung: "Verzweigung" },
  { zeige: "sonst [ ]", einfuegen: "sonst []", cursor: 7, bedeutung: "sonst" },
  { zeige: "befehl Name [ ]", einfuegen: "befehl ", cursor: 7, bedeutung: "eigene Anweisung festlegen" },
);

const PAAR: Record<string, string> = { "[": "]", "(": ")" };

/** Richtet die Hilfen am Kurzschrift-Feld ein; spiegel: farbige Anzeige über dem Feld; eigene: Namen der eigenen Anweisungen;
 *  weiter: Ziel für Tab, wenn kein Vorschlag steht (der Knopf „In Blöcke“).
 *  Vorschläge (G1): der Rest des ersten passenden Kürzels steht blass direkt hinter dem Cursor. */
export function richteKurzHilfeEin(feld: HTMLInputElement, spiegel: HTMLElement, eigene: () => string[], weiter?: HTMLElement): void {
  let treffer: Vorschlag[] = [];
  let wahl = 0;
  let wortLaenge = 0;
  const geaendert = () => feld.dispatchEvent(new Event("input", { bubbles: true }));
  const setze = (von: number, bis: number, text: string, cursor: number) => {
    feld.setRangeText(text, von, bis, "end");
    feld.setSelectionRange(von + cursor, von + cursor);
    geaendert();
  };
  const offen = () => treffer.length > 0;
  const entferneGeist = () => spiegel.querySelector(".k-geist")?.remove();
  const schliesse = () => {
    treffer = [];
    entferneGeist();
  };
  /** aktuelles Wort links vom Cursor; nur, wenn der Cursor am Wortende steht */
  const wort = (): [number, string] => {
    const pos = feld.selectionStart ?? 0;
    const m = /[A-Za-zÄÖÜäöüß_]+$/.exec(feld.value.slice(0, pos));
    const amEnde = !/[A-Za-zÄÖÜäöüß_?]/.test(feld.value[pos] ?? "");
    return m && amEnde && feld.selectionStart === feld.selectionEnd ? [pos - m[0].length, m[0]] : [pos, ""];
  };
  /** blasse Ergänzung in den Spiegel an die Cursor-Stelle setzen */
  const zeichneGeist = () => {
    entferneGeist();
    const v = treffer[wahl];
    if (!v) return;
    const rest = v.einfuegen.slice(wortLaenge).trimEnd();
    let stelle = feld.selectionStart ?? 0;
    const gang = document.createTreeWalker(spiegel, NodeFilter.SHOW_TEXT);
    for (let n = gang.nextNode() as Text | null; n; n = gang.nextNode() as Text | null) {
      if (stelle <= n.length) {
        const geist = Object.assign(document.createElement("span"), { className: "k-geist", textContent: rest });
        const danach = n.splitText(stelle);
        // nicht in einer farbigen oder markierten Hülle, sonst erbt die Ergänzung deren Farbe
        let ziel: Node = danach;
        while (ziel.parentNode && ziel.parentNode !== spiegel && ziel.previousSibling === null) ziel = ziel.parentNode;
        if (ziel.parentNode === spiegel && ziel !== danach) spiegel.insertBefore(geist, ziel.nextSibling);
        else danach.parentNode!.insertBefore(geist, danach);
        return;
      }
      stelle -= n.length;
    }
    spiegel.append(Object.assign(document.createElement("span"), { className: "k-geist", textContent: rest }));
  };
  const zeige = () => {
    const [, w] = wort();
    if (!w) return schliesse();
    const klein = w.toLowerCase();
    const alle: Vorschlag[] = [...KUERZEL, ...eigene().map((n) => ({ zeige: n, einfuegen: `${n} `, cursor: n.length + 1, bedeutung: "eigene Anweisung" }))];
    // nur echte Fortsetzungen des getippten Worts, und nur, wenn noch etwas zu ergänzen ist
    treffer = alle.filter((v) => v.einfuegen.toLowerCase().startsWith(klein) && v.einfuegen.slice(w.length).trim() !== "");
    wahl = 0;
    wortLaenge = w.length;
    zeichneGeist();
  };
  // zeichnet die App den Spiegel neu (Farben, Laufbalken), kommt die Ergänzung wieder dazu
  spiegel.addEventListener("neu-gezeichnet", zeichneGeist);
  const uebernimm = (i: number) => {
    const v = treffer[i];
    if (!v) return;
    const [von] = wort();
    const bis = feld.selectionStart ?? von;
    schliesse();
    // folgt schon ein Leerzeichen, keins doppelt einfügen
    const text = feld.value[bis] === " " && v.einfuegen.endsWith(" ") ? v.einfuegen.slice(0, -1) : v.einfuegen;
    setze(von, bis, text, Math.min(v.cursor, text.length));
  };

  feld.addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const pos = feld.selectionStart ?? 0;
    const ende = feld.selectionEnd ?? pos;
    const rechts = feld.value[pos];
    const links = feld.value[pos - 1];
    if (offen()) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        wahl = (wahl + (e.key === "ArrowDown" ? 1 : treffer.length - 1)) % treffer.length;
        return zeichneGeist();
      }
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        return uebernimm(wahl);
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation(); // Esc schließt zuerst nur die Vorschläge
        return schliesse();
      }
      if (e.key === "Enter") schliesse(); // Enter wandelt weiter um und übernimmt nichts
    }
    // ohne Vorschlag springt Tab auf „In Blöcke“ (auch in Safari, das Knöpfe sonst überspringt)
    if (e.key === "Tab" && !e.shiftKey && weiter) {
      e.preventDefault();
      schliesse();
      return weiter.focus();
    }
    if (feld.readOnly) return;
    if (PAAR[e.key]) {
      // Klammer auf: die schließende gleich dazu, Cursor dazwischen (eine Auswahl wird eingeklammert)
      e.preventDefault();
      const innen = feld.value.slice(pos, ende);
      setze(pos, ende, `${e.key}${innen}${PAAR[e.key]}`, 1 + innen.length);
    } else if ((e.key === "]" || e.key === ")") && pos === ende && rechts === e.key) {
      e.preventDefault(); // steht die schließende Klammer schon rechts: drüberspringen
      feld.setSelectionRange(pos + 1, pos + 1);
      zeige();
    } else if (e.key === "Backspace" && pos === ende && links && PAAR[links] === rechts) {
      e.preventDefault(); // leeres Paar: beide Klammern löschen
      setze(pos - 1, pos + 1, "", 0);
    } else if (/^\d$/.test(e.key) && pos === ende && /(^|[\s[\]])wh$/i.test(feld.value.slice(0, pos))) {
      // „wh3“: gleich die Zählschleife „wh 3 []“, der Cursor steht in der Klammer
      e.preventDefault();
      setze(pos, pos, ` ${e.key} []`, 4);
    } else if (/^\d$/.test(e.key) && pos === ende && rechts === "]" && /(^|[\s[\]])wh \d \[$/i.test(feld.value.slice(0, pos))) {
      // gleich danach eine zweite Ziffer: sie gehört zur Zahl („wh 3 []“ + 0 → „wh 30 []“)
      e.preventDefault();
      setze(pos - 2, pos - 2, e.key, 3);
    } else if (e.key === " " && pos === ende && rechts !== "[") {
      // nach „wh 4“ oder „whs (…)“ / „falls (…)“ folgt gleich der Rumpf
      const vorher = feld.value.slice(0, pos);
      if (/(^|[\s[\]])wh\s*\d+$/i.test(vorher) || nachBedingung(vorher)) {
        e.preventDefault();
        setze(pos, pos, " []", 2);
      }
    }
  });
  feld.addEventListener("input", zeige);
  feld.addEventListener("click", schliesse);
  feld.addEventListener("blur", schliesse);
}

/** Endet der Text mit „whs (…)“ oder „falls (…)“ (Klammern dürfen verschachtelt sein)? */
function nachBedingung(text: string): boolean {
  if (!text.endsWith(")")) return false;
  let tiefe = 0;
  for (let i = text.length - 1; i >= 0; i--) {
    if (text[i] === ")") tiefe++;
    else if (text[i] === "(" && --tiefe === 0) return /(^|[\s[\]])(whs|falls)\s*$/i.test(text.slice(0, i));
  }
  return false;
}
