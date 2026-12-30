// Bundles the site, then stamps index.html with a version made from the files' contents.
// Open pages compare that version with their own to notice an update (see src/update.js).
import { buildSync } from "esbuild";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

buildSync({ entryPoints: ["src/main.js"], bundle: true, minify: true, format: "esm", outfile: "docs/main.js", logLevel: "info" });
const html = readFileSync("docs/index.html", "utf8").replace(/main\.js(\?v=\w+)?"/, 'main.js"');
if (!html.includes('src="main.js"')) throw new Error("docs/index.html doesn't load main.js");
const hash = createHash("sha256").update(html);
for (const file of ["docs/main.js", "docs/csharp/worker.js"]) hash.update(readFileSync(file));
const version = hash.digest("hex").slice(0, 10);
writeFileSync("docs/index.html", html.replace('src="main.js"', `src="main.js?v=${version}"`));
console.log("Version", version);
