import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Tests that need the Firestore emulator. Run with: pnpm --filter web test:emulator
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.emulator.test.ts"],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
