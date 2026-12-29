// Small local server for trying the site. Usage: npm start, then open http://localhost:8080
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
const root = fileURLToPath(new URL("./docs", import.meta.url));
const types = { ".html": "text/html", ".js": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const port = process.env.PORT ?? 8080, cache = new Map();
createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const file = normalize(join(root, path === "/" ? "index.html" : path));
    if (!file.startsWith(root + sep)) throw 0;
    const runtime = path.startsWith("/csharp/runtime/");
    let body = runtime && cache.get(file);
    if (!body) { body = gzipSync(await readFile(file)); if (runtime) cache.set(file, body); }
    res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream", "content-encoding": "gzip",
      "content-length": body.length, "cache-control": /\.[a-z0-9]{10}\.(js|wasm)$/.test(file) ? "public, max-age=31536000, immutable" : "no-cache" });
    res.end(body);
  } catch { res.writeHead(404).end("Not found"); }
}).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port}`));
