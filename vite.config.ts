import { defineConfig } from "vitest/config";

// Für die Entwicklung mit dem PHP-Teil: z. B. `php -S localhost:8000 -t public` starten und
// NIKI_API=http://localhost:8000 setzen, dann leitet der Entwicklungsserver ./api/ dorthin weiter.
const api = process.env.NIKI_API;

export default defineConfig({
  base: "./",
  server: api ? { proxy: { "/api": { target: api, changeOrigin: true } } } : undefined,
  test: { environment: "jsdom" },
});
