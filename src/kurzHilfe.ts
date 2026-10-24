// Hilfen beim Tippen der Kurzschrift (Fabian 24.10.2026, Ideen 1, 2 und 6):
//  1 Vorschläge zum aktuellen Wort (Tab oder Klick übernimmt, Pfeile wählen, Esc schließt)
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

/** Richtet die Hilfen am Kurzschrift-Feld ein; eigene: Namen der eigenen Anweisungen; liste: Platz für die Vorschläge. */
export function richteKurzHilfeEin(feld: HTMLInputElement, liste: HTMLElement, eigene: () => string[]): void {
  let treffer: Vorschlag[] = [];
  let wahl = 0;
  const geaendert = () => feld.dispatchEvent(new Event("input", { bubbles: true }));
  const setze = (von: number, bis: number, text: string, cursor: number) => {
    feld.setRangeText(text, von, bis, "end");
    feld.setSelectionRange(von + cursor, von + cursor);
    geaendert();
  };
  const schliesse = () => {
    treffer = [];
    liste.hidden = true;
    liste.replaceChildren();
  };
  /** aktuelles Wort links vom Cursor */
  const wort = (): [number, string] => {
    const pos = feld.selectionStart ?? 0;
    const m = /[A-Za-zÄÖÜäöüß_]+$/.exec(feld.value.slice(0, pos));
    return m && feld.selectionStart === feld.selectionEnd ? [pos - m[0].length, m[0]] : [pos, ""];
  };
  const zeige = () => {
    const [, w] = wort();
    if (!w) return schliesse();
    const klein = w.toLowerCase();
    const alle: Vorschlag[] = [...KUERZEL, ...eigene().map((n) => ({ zeige: n, einfuegen: `${n} `, cursor: n.length + 1, bedeutung: "eigene Anweisung" }))];
    const vorne = alle.filter((v) => v.zeige.toLowerCase().startsWith(klein));
    const bedeutung = alle.filter((v) => !vorne.includes(v) && v.bedeutung.toLowerCase().split(/[\s…]+/).some((t) => t.startsWith(klein)));
    treffer = [...vorne, ...bedeutung].slice(0, 5);
    // nur das schon fertig getippte Kürzel ohne Vorlage: nichts anbieten
    if (treffer.length === 1 && treffer[0].zeige.replace(/\?$/, "").toLowerCase() === klein && treffer[0].einfuegen.trim() === treffer[0].zeige) treffer = [];
    if (!treffer.length) return schliesse();
    wahl = 0;
    liste.replaceChildren(...treffer.map((v, i) => {
      const k = document.createElement("button");
      k.type = "button";
      k.className = "kurz-vorschlag";
      k.tabIndex = -1;
      k.setAttribute("aria-selected", String(i === wahl));
      k.append(Object.assign(document.createElement("b"), { textContent: v.zeige }), Object.assign(document.createElement("small"), { textContent: v.bedeutung }));
      k.addEventListener("pointerdown", (e) => {
        e.preventDefault(); // Fokus bleibt im Feld
        uebernimm(i);
      });
      return k;
    }));
    liste.hidden = false;
  };
  const markiere = () => liste.querySelectorAll(".kurz-vorschlag").forEach((k, i) => k.setAttribute("aria-selected", String(i === wahl)));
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
    if (!liste.hidden) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        wahl = (wahl + (e.key === "ArrowDown" ? 1 : treffer.length - 1)) % treffer.length;
        return markiere();
      }
      if (e.key === "Tab") {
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
