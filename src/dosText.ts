// Retro-DOS (Darstellung „Kontrast“, Menüs M2): in Menüs und Fenstern nur ASCII-Zeichen.
// „…“ wird zu „...“, „›“ fällt weg (die Zeile bekommt per CSS „ ...“), Kürzel „?“ wird zu „Abfr“.
// Die Originaltexte bleiben gemerkt und kommen bei Hell und Dunkel zurück.

const BEREICHE = "#oeffnen-menue, #sichern-menue, #einstellungen-menue, #konto-menue, #kurz-vorschlaege, dialog";
const original = new WeakMap<Text, string>();
const kontrast = () => document.documentElement.classList.contains("kontrast");

function umwandeln(t: Text, s: string): string {
  if (t.parentElement?.classList.contains("kreis") && s === "?") return "Abfr";
  if (s === "noch kein Rang") return "Rang: noch keiner";
  return s.replace(/…/g, "...").replace(/\s*›/g, "");
}

function bearbeite(t: Text): void {
  if (!t.parentElement?.closest(BEREICHE)) return;
  const alt = original.get(t);
  // die App hat den Text inzwischen selbst neu gesetzt
  const quelle = alt !== undefined && t.data === umwandeln(t, alt) ? alt : t.data;
  if (kontrast()) {
    const neu = umwandeln(t, quelle);
    if (neu !== quelle) {
      original.set(t, quelle);
      if (t.data !== neu) t.data = neu;
    }
  } else if (alt !== undefined) {
    if (quelle === alt && t.data !== alt) t.data = alt;
    original.delete(t);
  }
}

function alle(wurzel: Node): void {
  if (wurzel.nodeType === Node.TEXT_NODE) return bearbeite(wurzel as Text);
  const gang = document.createTreeWalker(wurzel, NodeFilter.SHOW_TEXT);
  for (let n = gang.nextNode(); n; n = gang.nextNode()) bearbeite(n as Text);
}

/** Nach jedem Wechsel der Darstellung aufrufen. */
export function aktualisiereDosText(): void {
  for (const b of document.querySelectorAll(BEREICHE)) alle(b);
}

/** Beobachtet neu eingefügte oder geänderte Texte in Menüs und Fenstern. */
export function starteDosText(): void {
  new MutationObserver((liste) => {
    if (!kontrast()) return;
    for (const m of liste) {
      if (m.type === "characterData") bearbeite(m.target as Text);
      else m.addedNodes.forEach(alle);
    }
  }).observe(document.body, { subtree: true, childList: true, characterData: true });
  aktualisiereDosText();
}
