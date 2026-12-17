// Erzeugt public/levels/index.json aus den Welt-Dateien in public/levels (Unterordner = Gruppe).
// Aufruf: npm run levels
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const WURZEL = "public/levels";
const sortierung = new Intl.Collator("de", { numeric: true }).compare;

/** Lesbarer Titel aus dem Dateinamen: "A_6_Vorrat_gr.xml" -> "A6 Vorrat gr", "niki12.xml" -> "Niki 12". */
function titel(datei) {
  return datei
    .replace(/\.xml$/i, "")
    .replace(/^A_(\d+)_/, "A$1 ")
    .replace(/^niki(\d+)$/i, "Niki $1")
    .replace(/[_-]+/g, " ")
    .replace(/\bGaenge\b/, "Gänge")
    .replace(/\bMuell\b/, "Müll")
    .replace(/Fundstuecke/, "Fundstücke")
    .replace(/\bVorratsammeln\b/, "Vorrat sammeln");
}

/** Feste Namen und Reihenfolge für die Beispiele; alle anderen Dateien folgen alphabetisch. */
const BEISPIELE = [
  ["Spielwiese.xml", "Spielwiese"],
  ["Spielwiese-Loesung.xml", "Spielwiese mit Lösung"],
  ["Spielwiese-Schleife.xml", "Spielwiese mit Schleifen"],
  ["Zeit-Tunnel-Knick.xml", "Zeit-Tunnel: Knick"],
  ["Zeit-Tunnel-Zickzack.xml", "Zeit-Tunnel: Zickzack"],
  ["Zeit-Tunnel-Haken.xml", "Zeit-Tunnel: Haken"],
];

function levels(ordner) {
  return readdirSync(join(WURZEL, ordner))
    .filter((d) => d.toLowerCase().endsWith(".xml"))
    .sort(sortierung)
    .map((d) => ({ titel: titel(d), pfad: ordner ? `${ordner}/${d}` : d }));
}

const beispiele = levels("").map((l) => {
  const fest = BEISPIELE.findIndex(([datei]) => datei === l.pfad);
  return { ...l, titel: fest >= 0 ? BEISPIELE[fest][1] : l.titel, rang: fest >= 0 ? fest : BEISPIELE.length };
});
beispiele.sort((a, b) => a.rang - b.rang);
const gruppen = [{ name: "Beispiele", levels: beispiele.map(({ titel, pfad }) => ({ titel, pfad })) }];
for (const ordner of readdirSync(WURZEL).sort(sortierung)) {
  if (statSync(join(WURZEL, ordner)).isDirectory()) gruppen.push({ name: ordner, levels: levels(ordner) });
}
writeFileSync(join(WURZEL, "index.json"), JSON.stringify({ gruppen }, null, 2) + "\n");
console.log(gruppen.map((g) => `${g.name}: ${g.levels.length}`).join(", "));
