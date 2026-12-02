// IndexNow (Fabian 02.12.): meldet Bing (und damit DuckDuckGo) nach dem Hochladen alle Seiten aus der Sitemap.
// Der Schlüssel ist öffentlich (Datei public/<schlüssel>.txt auf dem Server), er beweist nur, dass die Meldung von nikineo.de kommt.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const wurzel = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const datei = readdirSync(join(wurzel, "public")).find((n) => /^[0-9a-f]{32}\.txt$/.test(n));
if (!datei) {
  console.error("IndexNow: keine Schlüsseldatei in public/ gefunden.");
  process.exit(1);
}
const schluessel = datei.slice(0, -4);
const sitemap = readFileSync(join(wurzel, "dist", "sitemap.xml"), "utf8");
const adressen = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const antwort = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: "nikineo.de", key: schluessel, keyLocation: `https://nikineo.de/${datei}`, urlList: adressen }),
});
console.log(`IndexNow: ${adressen.length} Seiten gemeldet, Antwort ${antwort.status}${antwort.ok ? " ✓" : ""}`);
