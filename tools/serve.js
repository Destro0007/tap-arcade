#!/usr/bin/env node
/*
 * Local test server with fake ads.
 *   node tools/serve.js [--port 8080] [--portal mock]
 * Open http://localhost:8080/ for the list of games. Each page load rebuilds
 * that game, so just edit and refresh. Add ?cover=1920x1080 to make a cover image.
 */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { ROOT, args, listGames, readJSON } = require("./lib");
const { buildOne } = require("./build");

const a = args();
const port = Number(a.port || 8080), portal = a.portal || "mock";
const DEV = path.join(ROOT, "dist", "_dev");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".ogg": "audio/ogg", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".md": "text/plain" };

http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (url === "/") {
    const items = listGames().map((g) => `<li><a href="/${g}/">${readJSON(path.join(ROOT, "games", g, "game.config.json")).title}</a> <small>(${g})</small></li>`);
    res.writeHead(200, { "content-type": "text/html" });
    return res.end(`<!doctype html><meta name=viewport content="width=device-width"><h1>Games (${portal} ads)</h1><ul>${items.join("")}</ul>`);
  }
  const [, slug, ...rest] = url.split("/");
  if (!listGames().includes(slug)) { res.writeHead(404); return res.end("not found"); }
  if (rest.length === 0) { res.writeHead(302, { location: `/${slug}/` }); return res.end(); }
  const file = rest.join("/") || "index.html";
  if (file === "index.html") buildOne(slug, portal, { outDir: path.join(DEV, slug), noZip: true });
  const p = path.join(DEV, slug, file);
  if (!p.startsWith(path.join(DEV, slug)) || !fs.existsSync(p)) { res.writeHead(404); return res.end("not found"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream", "cache-control": "no-store" });
  fs.createReadStream(p).pipe(res);
}).listen(port, () => console.log(`Games at http://localhost:${port}/  (Ctrl+C to stop)`));
