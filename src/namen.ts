// Eingabeprüfung für Namen: Vorname, Anfang des Benutzernamens, Namen eigener Anweisungen.
// Dieselben Regeln stehen in public/api/lib.php (der Server prüft immer noch einmal).
// Die Liste unpassender Wörter liegt nur auf dem Server; die App kennt sie nicht.

/** Namen eigener Anweisungen: höchstens so viele Buchstaben. */
export const MAX_ANWEISUNGSNAME = 15; // Arbeitsheft: z. B. „gangErkunden“ (Fabian 24.10.2026: 15 statt 10)
/** Höchstzahl bei „wiederhole n mal“. */
export const MAX_WIEDERHOLUNGEN = 99;

const UNSICHTBAR = /[\p{C}]/gu;

/** Vorname: nur Buchstaben (auch mit Akzent), Leerzeichen, Bindestrich, Apostroph; 2–30 Zeichen.
 *  Jeder Namensteil beginnt groß, der Rest ist klein (ANNA-lena → Anna-Lena). null = ungültig. */
export function pruefeVorname(eingabe: string): string | null {
  // bei mehreren Namen (Vor- und Nachname) nur der erste; Namen mit Bindestrich bleiben ganz
  const v = eingabe.replace(UNSICHTBAR, "").trim().split(/\s+/u)[0] ?? "";
  if (!/^\p{L}[\p{L}\p{M} '-]{1,29}$/u.test(v)) return null;
  return grossAnfang(v);
}

/** Jeder Teil (getrennt durch Leerzeichen oder Bindestrich) mit großem Anfangsbuchstaben, sonst klein. */
export function grossAnfang(v: string): string {
  return v
    .toLocaleLowerCase("de")
    .replace(/(^|[ -])(\p{L})/gu, (_, vor: string, b: string) => vor + b.toLocaleUpperCase("de"));
}

/** Ohne Akzente, Umlaute umgeschrieben, klein (Zoé → zoe, Jürgen → juergen). */
export function umschreiben(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

/** Anfang des Benutzernamens wie auf dem Server: erste 3 Buchstaben, mit x aufgefüllt. */
export function namensanfang(vorname: string): string {
  return umschreiben(vorname.trim()).replace(/[^a-z]/g, "").slice(0, 3).padEnd(3, "x");
}

/** Name einer eigenen Anweisung bei neuer Eingabe: nur Buchstaben (auch ä ö ü ß), höchstens 15.
 *  Leerzeichen, Unterstriche und Satzzeichen werden entfernt, nicht abgelehnt. */
export function anweisungsName(eingabe: string): string {
  return eingabe.replace(/[^A-Za-zÄÖÜäöüß]/g, "").slice(0, MAX_ANWEISUNGSNAME);
}

// ---------- Ersetzen unpassender Wörter (Regeln wie auf dem Server; Liste kommt von außen) ----------

export interface Namensliste {
  woerter: string[];
  ersatz: string[];
  fest?: Record<string, string>;
  erlaubt?: string[];
  anfaenge?: Record<string, string>;
}

/** Vergleichsform: klein, umgeschrieben, Ersatzzeichen, Lautgleiches, nur Buchstaben. */
export function vergleichsform(s: string): string {
  return umschreiben(s)
    .replace(/0/g, "o")
    .replace(/[1!|]/g, "i")
    .replace(/3/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/[5$]/g, "s")
    .replace(/7/g, "t")
    .replace(/chs|cks|ks/g, "x")
    .replace(/ck/g, "k")
    .replace(/ph/g, "f")
    .replace(/y/g, "i")
    .replace(/[^a-z]/g, "");
}
const ohneDoppel = (s: string) => s.replace(/(.)\1+/g, "$1");

/** Findet das Listenwort, das den Text trifft, oder null. */
function treffer(text: string, liste: Namensliste): string | null {
  const formen = [vergleichsform(text)];
  formen.push(ohneDoppel(formen[0]));
  if (!formen[0]) return null;
  const erlaubt = (liste.erlaubt ?? []).map(vergleichsform);
  if (erlaubt.includes(formen[0])) return null;
  for (const eintrag of liste.woerter) {
    const art = eintrag[0] === "=" || eintrag[0] === "^" ? eintrag[0] : "";
    const wort = vergleichsform(art ? eintrag.slice(1) : eintrag);
    if (!wort) continue;
    const varianten = [wort, ohneDoppel(wort)];
    for (const f of formen)
      for (const w of varianten) {
        if (art === "=" ? f === w : art === "^" ? f.startsWith(w) : f.includes(w)) return eintrag;
      }
  }
  return null;
}

/** Festes Ersatzwort, sonst ein freundliches Wort mit demselben Anfangsbuchstaben, das möglichst ähnlich klingt
 *  (längster gleicher Anfang, dann ähnliche Länge). Dasselbe Wort bekommt immer denselben Ersatz. */
function ersatzFuer(eintrag: string, liste: Namensliste, eingabe = eintrag): string {
  const rein = eintrag.replace(/^[=^]/, "");
  const fest = liste.fest?.[rein];
  if (fest) return fest;
  // ähnlich klingen soll es wie das, was eingegeben wurde
  const ziel = vergleichsform(eingabe) || vergleichsform(rein);
  let bestes = "";
  let wert = -1;
  for (const w of liste.ersatz) {
    const f = vergleichsform(w);
    if (!f || f[0] !== ziel[0]) continue;
    let gleich = 0;
    while (gleich < f.length && gleich < ziel.length && f[gleich] === ziel[gleich]) gleich++;
    const p = gleich * 100 - Math.abs(f.length - ziel.length);
    if (p > wert) {
      wert = p;
      bestes = w;
    }
  }
  if (bestes) return bestes;
  // kein Wort mit diesem Anfangsbuchstaben: aus dem Wort berechnet
  let h = 0;
  for (const z of rein) h = (h * 31 + z.charCodeAt(0)) % 1_000_003;
  return liste.ersatz[h % liste.ersatz.length] ?? "Sonne";
}

/** Ersetzt getroffene Wörter durch freundliche; auch getrennt geschriebene (alles zusammen geprüft). */
export function ersetzeWoerter(text: string, liste: Namensliste): string {
  let geaendert = false;
  const teile = text.split(/([\s\-_]+)/);
  const neu = teile.map((t, i) => {
    if (i % 2) return t;
    const e = treffer(t, liste);
    if (!e) return t;
    geaendert = true;
    return ersatzFuer(e, liste, t);
  });
  if (geaendert) return neu.join("");
  if (teile.length > 1) {
    const e = treffer(text, liste);
    if (e) return ersatzFuer(e, liste, text);
  }
  return text;
}

/** Anfang des Benutzernamens, mit Ersatz für unpassende Anfänge. */
export function sichererAnfang(vorname: string, liste: Namensliste): string {
  const a = namensanfang(vorname);
  return liste.anfaenge?.[a] ?? a;
}
