import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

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

// sitemap.xml: die App ist eine einzige Seite; lastmod ist der Tag des Builds, damit Suchmaschinen neue Fassungen erkennen
const sitemap = {
  name: "sitemap",
  apply: "build" as const,
  generateBundle(this: { emitFile: (f: { type: "asset"; fileName: string; source: string }) => void }) {
    const tag = new Date().toISOString().slice(0, 10);
    this.emitFile({
      type: "asset",
      fileName: "sitemap.xml",
      source: `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>https://nikineo.de/</loc>
    <lastmod>${tag}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`,
    });
  },
};

export default defineConfig({
  base: "./",
  plugins: [sitemap],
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
