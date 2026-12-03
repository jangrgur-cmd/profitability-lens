// serve.mjs: a small static file server for trying the site locally.
//
//   node scripts/serve.mjs            serves the repository on http://localhost:5180
//   node scripts/serve.mjs . 8080     another folder or port (or set PORT)
//
// No dependencies (Node's http module only). Pages are served with
// "no-store", so an edited file shows on the next reload. Only files inside
// the folder are served. For local development only; the published site is
// served by GitHub Pages.

import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(process.argv[2] ?? join(fileURLToPath(import.meta.url), "..", ".."));
// PORT wins when a tool that starts the server sets it (it may move the port).
const port = Number(process.env.PORT ?? process.argv[3] ?? 5180);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".txt": "text/plain; charset=utf-8",
  ".sql": "text/plain; charset=utf-8",
};

/** The file a URL path points to inside root, a folder's index.html, or null. */
function fileFor(urlPath) {
  let path;
  try {
    path = resolve(join(root, decodeURIComponent(urlPath.split("?")[0])));
  } catch {
    return null;
  }
  if (path !== root && !path.startsWith(root + sep)) return null;
  try {
    const stat = statSync(path);
    if (stat.isDirectory()) return fileFor(`${urlPath.replace(/\/?(\?.*)?$/, "")}/index.html`);
    return stat.isFile() ? path : null;
  } catch {
    return null;
  }
}

createServer((req, res) => {
  // A folder without its trailing slash: redirect, so its relative links resolve.
  const plain = req.url.split("?")[0];
  if (!plain.endsWith("/") && !extname(plain) && fileFor(`${plain}/index.html`)) {
    res.writeHead(301, { Location: `${plain}/` }).end();
    return;
  }
  const file = fileFor(req.url);
  if (!file) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }).end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": TYPES[extname(file).toLowerCase()] ?? "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Serving ${root} on http://localhost:${port}`));
