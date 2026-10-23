// Eingabeprüfung für alle Textfelder: unpassende Wörter ersetzt der Server durch freundliche (dieselbe Prüfung
// wie beim Vornamen). Die Liste liegt nur auf dem Server; ohne Server bleibt der Text, wie er ist.
// Neue Felder bekommen die Prüfung automatisch (Ereignis „change“ auf dem ganzen Dokument);
// ausnehmen lässt sich ein Feld mit data-ohne-pruefung (z. B. Benutzername, Zahlen, Kurzschrift).
import * as konto from "./konto";

const geprueft = new Map<string, Promise<string>>();

/** Text nach der Eingabeprüfung (mit Ersatzwörtern); bei Fehlern oder ohne Server unverändert */
export function pruefeText(text: string): Promise<string> {
  const t = text.trim();
  if (!t || !konto.verfuegbar()) return Promise.resolve(text);
  if (!geprueft.has(t)) {
    geprueft.set(
      t,
      konto
        .rufe("text_pruefen", { text: t.slice(0, 200) })
        .then((a) => (a.ok === true && typeof a.text === "string" ? a.text : t))
        .catch(() => t),
    );
  }
  return geprueft.get(t)!.then((neu) => (neu === t ? text : neu));
}

const ART = new Set(["text", "search", ""]);
/** Prüft jedes Textfeld, sobald man es verlässt oder mit Enter bestätigt. */
export function richteEingabePruefungEin(): void {
  document.addEventListener(
    "change",
    (e) => {
      const feld = e.target;
      if (!(feld instanceof HTMLInputElement || feld instanceof HTMLTextAreaElement)) return;
      if (feld instanceof HTMLInputElement && !ART.has(feld.type)) return;
      if (feld.closest("[data-ohne-pruefung]")) return;
      const vorher = feld.value;
      void pruefeText(vorher).then((neu) => {
        if (neu !== vorher && feld.value === vorher) {
          feld.value = neu;
          feld.dispatchEvent(new Event("input", { bubbles: true }));
        }
      });
    },
    true,
  );
}
