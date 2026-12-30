import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

const VERSION_LENGTH = 10;

/**
 * Adds a version to the script's address, such as main.js?v=2565d4f0b0.
 * The version changes whenever the site changes, and src/update.js uses it to notice updates.
 */
function addSiteVersion() {
  return {
    name: "add-site-version",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle }) {
        const siteVersion = createHash("sha256")
          .update(html)
          .update(bundle["main.js"].code)
          .update(readFileSync("public/csharp/worker.js"))
          .digest("hex")
          .slice(0, VERSION_LENGTH);

        return html.replace('main.js"', `main.js?v=${siteVersion}"`);
      },
    },
  };
}

export default defineConfig({
  base: "./", // relative addresses, so the site works on any host and in any folder
  plugins: [addSiteVersion()],
  build: {
    outDir: "docs", // GitHub Pages publishes this folder
    emptyOutDir: true,
    modulePreload: false,
    rollupOptions: {
      // Keep the name main.js. Students' open pages look for it to find new versions.
      output: { entryFileNames: "main.js" },
    },
  },
  server: { port: 8080, strictPort: true },
  preview: { port: 8080, strictPort: true },
  test: { include: ["src/**/*.test.js"] },
});
