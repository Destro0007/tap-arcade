#!/usr/bin/env node
/*
 * Build your own free game website ("hub") into site/.
 *   node tools/hub.js [--date 2026-12-20] [--all]
 * - release.json lists the games in release order and a start date: game N
 *   goes live N days after startDate, so the site gets one new game each day.
 *   A GitHub Action (.github/workflows/daily.yml) runs this every morning and
 *   publishes site/ to GitHub Pages for free.
 * - Every game also has a built-in Daily Challenge (same level for everyone that
 *   day) and a streak counter, so players have a reason to come back daily.
 * - Ads on the hub: if a game is live on GameDistribution, put its embed URL in
 *   game.config.json -> portals.gamedistribution.embedUrl and the hub shows that
 *   version (GameDistribution ads, revenue to your GD account). Otherwise it
 *   uses the ad-free web build.
 */
const fs = require("fs");
const path = require("path");
const { ROOT, readJSON, args, gameDir } = require("./lib");
const { buildOne } = require("./build");

const a = args();
const rel = readJSON(path.join(ROOT, "release.json"));
const SITE = path.join(ROOT, "site");
const today = a.date ? new Date(a.date + "T12:00:00Z") : new Date();
const start = new Date(rel.startDate + "T00:00:00Z");
const daysIn = Math.floor((today - start) / 864e5);
const released = a.all ? rel.order : rel.order.slice(0, Math.max(0, Math.min(rel.order.length, daysIn + 1)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(SITE, { recursive: true });
const cards = [];
for (const slug of released) {
  const cfg = readJSON(path.join(gameDir(slug), "game.config.json"));
  const embed = ((cfg.portals || {}).gamedistribution || {}).embedUrl;
  buildOne(slug, "web", { outDir: path.join(SITE, "play", slug), noZip: true });
  const tpl = readJSON(path.join(ROOT, "templates", cfg.template, "template.json"));
  // Wrapper page: full-screen iframe (GD embed if you have one, else local build)
  fs.writeFileSync(path.join(SITE, `${slug}.html`), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cfg.title)}: play free online</title>
<meta name="description" content="${esc(tpl.description)} Free, no download, daily challenge.">
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:calc(100% - 36px)}a{color:#fff;font:15px system-ui;display:block;height:36px;line-height:36px;padding:0 12px;background:#111;text-decoration:none}</style>
</head><body><a href="index.html">← All games</a><iframe src="${esc(embed || `play/${slug}/`)}" allow="autoplay; fullscreen" allowfullscreen></iframe></body></html>`);
  cards.push({ slug, title: cfg.title, desc: tpl.description, p: cfg.palette });
}
const newest = cards[cards.length - 1];
const nextCount = rel.order.length - released.length;
const card = (c, big) => `<a class="card${big ? " big" : ""}" href="${c.slug}.html" style="background:linear-gradient(135deg,${c.p.bgTop},${c.p.bgBottom});color:${c.p.text}">
<span class="dot" style="background:${c.p.accent}"></span><b>${esc(c.title)}</b><small>${esc(c.desc)}</small>${big ? '<em>NEW TODAY · play the daily challenge</em>' : ""}</a>`;
fs.writeFileSync(path.join(SITE, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(rel.siteTitle)}</title>
<meta name="claude:search" content="An arcade website of small one-tap browser games, with a featured new game and a grid of game cards. Each game has a daily challenge, streaks and unlockable colours. Similar to hyper-casual mobile games.">
<meta name="description" content="${esc(rel.siteTagline)}">
<style>body{margin:0;font-family:system-ui,sans-serif;background:#0d0f1a;color:#fff}header{padding:24px 16px 8px;text-align:center}
h1{margin:0;font-size:34px}p{opacity:.8}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;padding:16px;max-width:1100px;margin:auto}
.card{border-radius:16px;padding:18px;min-height:120px;display:flex;flex-direction:column;gap:6px;text-decoration:none;box-shadow:0 6px 20px #0006;position:relative}
.card b{font-size:22px}.card small{opacity:.85}.card em{font-style:normal;font-weight:700;margin-top:auto}.big{grid-column:1/-1;min-height:170px}.big b{font-size:32px}
.dot{position:absolute;right:16px;top:16px;width:22px;height:22px;border-radius:50%}footer{text-align:center;padding:24px;opacity:.6;font-size:14px}</style></head>
<body><header><h1>${esc(rel.siteTitle)}</h1><p>${esc(rel.siteTagline)}</p></header>
<div class="grid">${newest ? card(newest, true) : "<p>First game coming soon.</p>"}${cards.slice(0, -1).reverse().map((c) => card(c)).join("")}</div>
<footer>${nextCount > 0 ? `🔔 A new game drops tomorrow. ${nextCount} more coming.` : "Come back daily for the daily challenge."}<br>
Games built with original code and art. Asset credits are in each game's CREDITS.md.</footer></body></html>`);
fs.writeFileSync(path.join(SITE, ".nojekyll"), "");
console.log(`site/ built: ${released.length} of ${rel.order.length} games released (day ${daysIn + 1}). Newest: ${newest ? newest.title : "none"}`);
