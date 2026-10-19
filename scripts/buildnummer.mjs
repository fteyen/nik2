// Zählt die Buildnummer hoch: Jahr.Monat.Buchstabe (z. B. 2026.10.a). Der Buchstabe beginnt jeden Monat
// wieder bei a; nach z folgt aa, ab, … Die Nummer steht in buildnummer.txt und wird beim Build in die App übernommen.
// Aufruf über `npm run build` (zählt hoch) oder `node scripts/buildnummer.mjs --zeigen` (nur anzeigen).
import { readFileSync, writeFileSync } from "node:fs";

const DATEI = new URL("../buildnummer.txt", import.meta.url);
const jetzt = new Date();
const monat = `${jetzt.getFullYear()}.${String(jetzt.getMonth() + 1).padStart(2, "0")}`;

let alt = "";
try {
  alt = readFileSync(DATEI, "utf8").trim();
} catch {
  /* noch keine Nummer */
}
if (process.argv.includes("--zeigen")) {
  console.log(alt || "(noch keine)");
  process.exit(0);
}

/** a → b, z → aa, az → ba */
function naechster(b) {
  const z = [...b].map((c) => c.charCodeAt(0) - 97);
  let i = z.length - 1;
  while (i >= 0 && z[i] === 25) z[i--] = 0;
  if (i < 0) z.unshift(0);
  else z[i]++;
  return z.map((n) => String.fromCharCode(97 + n)).join("");
}

const [jahr, mon, buchstabe] = alt.split(".");
const neu = alt && `${jahr}.${mon}` === monat && buchstabe ? `${monat}.${naechster(buchstabe)}` : `${monat}.a`;
writeFileSync(DATEI, `${neu}\n`);
console.log(`Buildnummer ${neu}`);
