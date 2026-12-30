import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vitest/config";

const VERSION_LENGTH = 10;
const CHALLENGES_FOLDER = "public/challenges";

/**
 * Adds a version to the script and style addresses, such as main.js?v=2565d4f0b0.
 * The version changes whenever the site changes, and src/services/siteUpdate.js uses it to notice updates.
 */
function addSiteVersion() {
  return {
    name: "add-site-version",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, { bundle }) {
        const hash = createHash("sha256").update(html);
        for (const file of Object.values(bundle)) {
          hash.update(file.code ?? file.source);
        }
        for (const fileName of readdirSync(CHALLENGES_FOLDER)) {
          hash.update(readFileSync(`${CHALLENGES_FOLDER}/${fileName}`));
        }
        const siteVersion = hash.digest("hex").slice(0, VERSION_LENGTH);

        return html
          .replace('main.js"', `main.js?v=${siteVersion}"`)
          .replace('main.css"', `main.css?v=${siteVersion}"`);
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
      output: { entryFileNames: "main.js", assetFileNames: "main[extname]" },
    },
  },
  worker: {
    format: "es",
    rollupOptions: { output: { entryFileNames: "csharp/[name].js" } },
  },
  server: { port: 8080, strictPort: true },
  preview: { port: 8080, strictPort: true },
  test: { include: ["src/**/*.test.js"] },
});
