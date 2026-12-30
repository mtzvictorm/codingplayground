import { defineConfig } from "vitest/config";

// These tests need the .NET SDK, so they have their own settings and "npm test" doesn't run them.
export default defineConfig({
  test: {
    include: ["server/tests/**/*.test.js"],
    fileParallelism: false, // one file at a time, because they share the test database
  },
});
