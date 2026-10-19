// Zählt die Buildnummer hoch: yy.name (z. B. 26.ben). Die Namen gehen alphabetisch von adam bis zoi;
// mit jedem neuen Jahr beginnt es wieder bei adam, nach zoi folgt adam2, ben2, …
// Die Nummer steht in buildnummer.txt und wird beim Build in die App übernommen.
// Aufruf über `npm run build:neu` (zählt hoch; `npm run build` lässt die Nummer stehen) oder `node scripts/buildnummer.mjs --zeigen` (nur anzeigen).
import { readFileSync, writeFileSync } from "node:fs";

export const NAMEN = ["adam", "ben", "cleo", "dan", "emil", "finn", "gina", "hugo", "ida", "jan", "kai", "lea", "max",
  "nina", "otto", "paul", "quin", "rosa", "sam", "tom", "uwe", "vera", "wim", "xavi", "yara", "zoi"];

const DATEI = new URL("../buildnummer.txt", import.meta.url);
const jahr = String(new Date().getFullYear() % 100).padStart(2, "0");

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

let neu = `${jahr}.${NAMEN[0]}`;
const treffer = /^(\d{2})\.([a-z]+?)(\d*)$/.exec(alt);
if (treffer && treffer[1] === jahr) {
  const runde = Number(treffer[3] || 1);
  const i = NAMEN.indexOf(treffer[2]);
  if (i >= 0) {
    const weiter = i + 1 < NAMEN.length;
    const naechsteRunde = weiter ? runde : runde + 1;
    neu = `${jahr}.${NAMEN[weiter ? i + 1 : 0]}${naechsteRunde > 1 ? naechsteRunde : ""}`;
  }
} else if (/^\d{4}\.\d{2}\.a$/.test(alt) && alt.startsWith(`20${jahr}`)) {
  // Umstellung vom alten Schema: 2026.10.a war der erste Build („adam“)
  neu = `${jahr}.${NAMEN[1]}`;
}
writeFileSync(DATEI, `${neu}\n`);
console.log(`Buildnummer ${neu}`);
