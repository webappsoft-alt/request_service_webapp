import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const webRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Kitchen Rooms studio unit tests: npm run test:kitchen-rooms
export default defineConfig({
  root: webRoot,
  test: {
    environment: "node",
    // Some 3D geometry tests take several seconds when the suite runs in parallel.
    testTimeout: 30000,
    include: ["modules/kitchen-rooms/lib/**/__tests__/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": webRoot },
  },
});
