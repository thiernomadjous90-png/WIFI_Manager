import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    globals: false,
    // NOTE: ne prend que les tests unitaires à la racine de /tests — les
    // tests d'intégration (tests/integration/*.test.ts) ont leur propre
    // config (vitest.integration.config.ts) car ils ont besoin d'une vraie
    // base de données et d'un environnement Node, pas jsdom.
    include: ["tests/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
