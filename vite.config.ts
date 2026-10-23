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

export default defineConfig({
  base: "./",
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
