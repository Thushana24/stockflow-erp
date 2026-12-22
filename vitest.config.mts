import { defineConfig } from "vitest/config";
import { resolve } from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "server-only": resolve(process.cwd(), "node_modules/next/dist/compiled/server-only/empty.js"),
    },
  },

  test: {
    environment: "node",
    globals: false,
    include: ["src/**/*.test.ts"],

    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
    },
  },
});
