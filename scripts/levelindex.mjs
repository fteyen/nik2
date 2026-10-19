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
    .replace(/ Loesung$/, " (Lösung)")
    .replace(/ Schleife$/, " (Lösung mit Schleifen)");
}

function levels(ordner) {
  return readdirSync(join(WURZEL, ordner))
    .filter((d) => d.toLowerCase().endsWith(".xml"))
    .sort(sortierung)
    .map((d) => ({ titel: titel(d), pfad: ordner ? `${ordner}/${d}` : d }));
}

const gruppen = [{ name: "Beispiele", levels: levels("") }];
for (const ordner of readdirSync(WURZEL).sort(sortierung)) {
  if (statSync(join(WURZEL, ordner)).isDirectory()) gruppen.push({ name: ordner, levels: levels(ordner) });
}
writeFileSync(join(WURZEL, "index.json"), JSON.stringify({ gruppen }, null, 2) + "\n");
console.log(gruppen.map((g) => `${g.name}: ${g.levels.length}`).join(", "));
