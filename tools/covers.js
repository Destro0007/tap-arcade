#!/usr/bin/env node
/*
 * Make the cover images portals ask for, using the Chrome you already have.
 *   node tools/covers.js <slug|--all>
 * Writes dist/covers/<slug>-1920x1080.png, -800x1200.png, -800x800.png, -1200x630.png
 * and games/<slug>/og.png (the picture WhatsApp/Instagram show when someone shares a link)
 * (CrazyGames needs all three; Poki and GameDistribution use similar sizes).
 * Set CHROME=/path/to/chrome if it is not found automatically.
 * Alternative without this script: open the game with ?cover=1920x1080 and click Download.
 */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const { pathToFileURL } = require("url");
const { ROOT, args, listGames } = require("./lib");
const { buildOne } = require("./build");

const CANDIDATES = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].filter(Boolean);
const chrome = CANDIDATES.find((p) => fs.existsSync(p));
if (!chrome) { console.error("Chrome/Edge not found. Set CHROME=/path/to/chrome"); process.exit(1); }

const a = args();
const slugs = a.all ? listGames() : a._;
const SIZES = [[1920, 1080], [800, 1200], [800, 800], [1200, 630]];  // 1200x630 = link preview (og.png)
const outDir = path.join(ROOT, "dist", "covers");
fs.mkdirSync(outDir, { recursive: true });
for (const slug of slugs) {
  const dir = path.join(ROOT, "dist", "_cover", slug);
  buildOne(slug, "web", { outDir: dir, noZip: true });
  for (const [w, h] of SIZES) {
    const url = pathToFileURL(path.join(dir, "index.html")).href + `?cover=${w}x${h}`;
    const out = path.join(outDir, `${slug}-${w}x${h}.png`);
    // The page puts the finished image in a download link; read it from the DOM.
    const dom = execFileSync(chrome, ["--headless=new", "--disable-gpu", `--window-size=${w},${h}`,
      "--virtual-time-budget=3000", "--dump-dom", url], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] });
    const m = /href="data:image\/png;base64,([^"]+)"/.exec(dom);
    if (!m) { console.error(`could not render ${slug} ${w}x${h}`); continue; }
    fs.writeFileSync(out, Buffer.from(m[1], "base64"));
    if (w === 1200) fs.copyFileSync(out, path.join(ROOT, "games", slug, "og.png"));  // used by hub.js
    console.log("wrote " + path.relative(ROOT, out));
  }
}
