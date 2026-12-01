import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
// @ts-expect-error reines JavaScript ohne Typen
import { ADRESSE, seiten, seitenPfade } from "./scripts/seiten.mjs";

// Buildnummer (Jahr.Monat.Buchstabe) aus buildnummer.txt, in der App auf der Info-Seite sichtbar
let buildnummer = "Entwicklung";
try {
  buildnummer = readFileSync(new URL("./buildnummer.txt", import.meta.url), "utf8").trim() || buildnummer;
} catch {
  /* noch keine Buildnummer */
}

// Für die Entwicklung mit dem PHP-Teil: z. B. `php -S localhost:8000 -t public` starten und
// NIKI_API=http://localhost:8000 setzen, dann leitet der Entwicklungsserver ./api/ dorthin weiter.
const api = process.env.NIKI_API;

// Eigene Seiten (Für Lehrkräfte, Die Level, Impressum und Datenschutz) und sitemap.xml mit allen Adressen;
// lastmod ist der Tag des Builds, damit Suchmaschinen neue Fassungen erkennen
const seitenUndSitemap = {
  name: "seiten-und-sitemap",
  apply: "build" as const,
  generateBundle(this: { emitFile: (f: { type: "asset"; fileName: string; source: string }) => void }) {
    for (const [fileName, source] of seiten()) this.emitFile({ type: "asset", fileName, source });
    const tag = new Date().toISOString().slice(0, 10);
    const eintrag = (pfad: string, prio: string) =>
      `  <url>\n    <loc>${ADRESSE}${pfad}</loc>\n    <lastmod>${tag}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${prio}</priority>\n  </url>`;
    const urls = [eintrag("", "1.0"), ...seitenPfade.map((p: string) => eintrag(p, p === "impressum/" ? "0.3" : "0.7"))].join("\n");
    this.emitFile({
      type: "asset",
      fileName: "sitemap.xml",
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    });
  },
};

export default defineConfig({
  base: "./",
  plugins: [seitenUndSitemap],
  // __BUILDZEIT__: hängt an Level-Dateien, damit der Browser nach jedem Build frische Fassungen lädt
  define: { __BUILDNUMMER__: JSON.stringify(buildnummer), __BUILDZEIT__: JSON.stringify(String(Date.now())) },
  server: api ? { proxy: { "/api": { target: api, changeOrigin: true } } } : undefined,
  build: {
    // Blockly allein ist gut 800 kB groß (gepackt etwa 230 kB); das ist für die App normal.
    chunkSizeWarningLimit: 1200,
    rolldownOptions: {
      output: {
        // Blockly in eine eigene Datei: Sie ändert sich selten und bleibt bei Updates im Browser-Cache.
        advancedChunks: { groups: [{ name: "blockly", test: /node_modules[\/](blockly|@blockly)/ }] },
      },
    },
  },
  test: { environment: "jsdom" },
});
