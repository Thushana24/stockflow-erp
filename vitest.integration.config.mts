import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(process.cwd(), "src"),
      "server-only": resolve(process.cwd(), "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  },

  test: {
    environment: "node",
    globals: false,

    include: ["src/**/*.integration.test.ts"],

    setupFiles: ["./tests/integration/setup.ts"],

    testTimeout: 15000,
    hookTimeout: 15000,

    fileParallelism: false,
  },
});
