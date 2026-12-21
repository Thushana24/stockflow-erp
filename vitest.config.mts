import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // ... Specify options here.
    environment: "node",
    globals: false,
    include: ["src/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
    },
  },
});
