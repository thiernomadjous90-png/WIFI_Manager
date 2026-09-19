import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    include: ["tests/integration/*.test.ts"],
    setupFiles: ["./tests/integration/setup.ts"],
    // NOTE: tous ces tests partagent un seul fichier SQLite (prisma/test.db)
    // — exécution séquentielle obligatoire pour éviter que deux tests
    // n'écrivent en même temps et se marchent dessus (rules.md #5, tests
    // fiables et déterministes avant tout).
    fileParallelism: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
