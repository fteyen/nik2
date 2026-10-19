import { defineConfig } from "vitest/config";

// Für die Entwicklung mit dem PHP-Teil: z. B. `php -S localhost:8000 -t public` starten und
// NIKI_API=http://localhost:8000 setzen, dann leitet der Entwicklungsserver ./api/ dorthin weiter.
const api = process.env.NIKI_API;

export default defineConfig({
  base: "./",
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
