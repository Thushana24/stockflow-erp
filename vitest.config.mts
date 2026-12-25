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
    include: ["src/**/*.test.ts"],
    exclude: ["src/**/*.integration.test.ts"],

    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
    },
  },
});
