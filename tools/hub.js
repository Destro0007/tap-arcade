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
 * - Google AdSense (optional, needs approval and your own domain): fill
 *   release.json -> adsense.client (ca-pub-...) and adsense.slot. Ad boxes then
 *   appear on the home page only, never on top of a game.
 * - Sharing: release.json -> siteUrl makes WhatsApp/Instagram/X show a big
 *   preview picture (games/<slug>/og.png, made by tools/covers.js).
 */
const fs = require("fs");
const path = require("path");
const { ROOT, readJSON, args, gameDir } = require("./lib");
const { buildOne } = require("./build");

const a = args();
const rel = readJSON(path.join(ROOT, "release.json"));
const SITE = path.join(ROOT, "site");
// Days count in India time, so a late-running Action still releases the right game.
const today = new Date((a.date || new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)) + "T12:00:00Z");
const start = new Date(rel.startDate + "T00:00:00Z");
const daysIn = Math.floor((today - start) / 864e5);
const released = a.all ? rel.order : rel.order.slice(0, Math.max(0, Math.min(rel.order.length, daysIn + 1)));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

fs.rmSync(SITE, { recursive: true, force: true });
fs.mkdirSync(path.join(SITE, "og"), { recursive: true });
const siteUrl = (rel.siteUrl || "").replace(/\/?$/, "/");
const ads = rel.adsense || {};
const adsOn = /^ca-pub-\d+$/.test(ads.client || "");
const adScript = adsOn ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads.client}" crossorigin="anonymous"></script>` : "";
const adBox = adsOn && ads.slot ? `<div class="ad"><ins class="adsbygoogle" style="display:block" data-ad-client="${ads.client}" data-ad-slot="${esc(ads.slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>` : "";
const og = (title, desc, img, url) => `<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">${siteUrl && img ? `<meta property="og:image" content="${siteUrl}${img}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">` : ""}
${siteUrl ? `<meta property="og:url" content="${siteUrl}${url}">` : ""}<meta name="twitter:card" content="summary_large_image">`;
const shareJs = (title) => `<script>{const b=document.getElementById('shareSite');if(b)b.onclick=async()=>{const url=location.href.split('#')[0].split('?')[0],text=${JSON.stringify(title)};try{if(navigator.share)return await navigator.share({title:text,text,url});await navigator.clipboard.writeText(text+' '+url);b.textContent='Link copied ✓'}catch(e){}}}</script>`;

const cards = [];
for (const slug of released) {
  const cfg = readJSON(path.join(gameDir(slug), "game.config.json"));
  const embed = ((cfg.portals || {}).gamedistribution || {}).embedUrl;
  buildOne(slug, "web", { outDir: path.join(SITE, "play", slug), noZip: true });
  const tpl = readJSON(path.join(ROOT, "templates", cfg.template, "template.json"));
  const ogSrc = path.join(gameDir(slug), "og.png");
  const hasOg = fs.existsSync(ogSrc);
  if (hasOg) fs.copyFileSync(ogSrc, path.join(SITE, "og", `${slug}.png`));
  const desc = `${tpl.description} Free, no download. New daily challenge every day.`;
  // Wrapper page: full-screen game. Passes ?beat=N&from=Name challenge links through to the game.
  const src = embed || `play/${slug}/`;
  fs.writeFileSync(path.join(SITE, `${slug}.html`), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(cfg.title)}: play free online</title>
<meta name="description" content="${esc(desc)}">
${og(cfg.title + " 🎮 Can you beat my score?", desc, hasOg ? `og/${slug}.png` : "", `${slug}.html`)}
<style>html,body{margin:0;height:100%;background:#000}iframe{border:0;width:100%;height:calc(100% - 40px);display:block}
nav{display:flex;height:40px;background:#111;font:15px system-ui}nav a,nav button{color:#fff;background:none;border:0;font:inherit;padding:0 14px;text-decoration:none;cursor:pointer;display:flex;align-items:center}nav button{margin-left:auto;background:#25d366;color:#062;font-weight:700}</style>
</head><body><nav><a href="index.html">← All games</a><button id="shareSite">📤 Share</button></nav>
<iframe id="g" title="${esc(cfg.title)}" allow="autoplay; fullscreen; web-share; clipboard-write" allowfullscreen></iframe>
<script>{const q=location.search.match(/[?&](beat=\\d{1,5}(&from=[^&]{1,40})?)/);document.getElementById('g').src=${JSON.stringify(src)}+(q&&!${JSON.stringify(!!embed)}?'?'+q[1]:'')}</script>
${shareJs(cfg.title + " – free one-tap game. Can you beat my score?")}</body></html>`);
  cards.push({ slug, title: cfg.title, desc: tpl.description, p: cfg.palette, hasOg });
}
const newest = cards[cards.length - 1];
const nextCount = rel.order.length - released.length;
const card = (c, big) => `<a class="card${big ? " big" : ""}" href="${c.slug}.html" style="background:linear-gradient(135deg,${c.p.bgTop},${c.p.bgBottom});color:${c.p.text}">
<span class="dot" style="background:${c.p.accent}"></span><b>${esc(c.title)}</b><small>${esc(c.desc)}</small>${big ? "<em>NEW TODAY · play the daily challenge</em>" : ""}</a>`;
fs.writeFileSync(path.join(SITE, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(rel.siteTitle)}</title>
<meta name="claude:search" content="An arcade website of small one-tap browser games, with a featured new game and a grid of game cards. Each game has a daily challenge, streaks, unlockable colours and share-your-score challenge links. Similar to hyper-casual mobile games.">
<meta name="description" content="${esc(rel.siteTagline)}">
${og(rel.siteTitle, rel.siteTagline, newest && newest.hasOg ? `og/${newest.slug}.png` : "", "")}
${adScript}
<style>body{margin:0;font-family:system-ui,sans-serif;background:#0d0f1a;color:#fff}header{padding:24px 16px 8px;text-align:center}
h1{margin:0;font-size:34px}p{opacity:.8}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;padding:16px;max-width:1100px;margin:auto}
.card{border-radius:16px;padding:18px;min-height:120px;display:flex;flex-direction:column;gap:6px;text-decoration:none;box-shadow:0 6px 20px #0006;position:relative}
.card b{font-size:22px}.card small{opacity:.85}.card em{font-style:normal;font-weight:700;margin-top:auto}.big{grid-column:1/-1;min-height:170px}.big b{font-size:32px}
.dot{position:absolute;right:16px;top:16px;width:22px;height:22px;border-radius:50%}footer{text-align:center;padding:24px;opacity:.6;font-size:14px}
#shareSite{font:inherit;font-weight:700;border:0;border-radius:999px;padding:10px 20px;background:#25d366;color:#062;cursor:pointer}.ad{max-width:1100px;margin:0 auto;padding:0 16px;min-height:90px}</style></head>
<body><header><h1>${esc(rel.siteTitle)}</h1><p>${esc(rel.siteTagline)}</p><button id="shareSite">📤 Share with friends</button></header>
<div class="grid">${newest ? card(newest, true) : "<p>First game coming soon.</p>"}</div>${adBox}
<div class="grid">${cards.slice(0, -1).reverse().map((c) => card(c)).join("")}</div>
<footer>${nextCount > 0 ? `🔔 A new game drops tomorrow. ${nextCount} more coming.` : "Come back daily for the daily challenge."}<br>
Games built with original code and art. Asset credits are in each game's CREDITS.md.</footer>
${shareJs(rel.siteTitle + " – a new free one-tap game every day")}</body></html>`);
if (adsOn) fs.writeFileSync(path.join(SITE, "ads.txt"), `google.com, ${ads.client.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n`);
fs.writeFileSync(path.join(SITE, ".nojekyll"), "");
// Free search traffic: tell Google/Bing which pages exist.
if (siteUrl) {
  const day = today.toISOString().slice(0, 10);
  fs.writeFileSync(path.join(SITE, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ["", ...released.map((s) => `${s}.html`)].map((u) => `<url><loc>${siteUrl}${u}</loc><lastmod>${day}</lastmod></url>`).join("\n") + "\n</urlset>\n");
  fs.writeFileSync(path.join(SITE, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${siteUrl}sitemap.xml\n`);
}
console.log(`site/ built: ${released.length} of ${rel.order.length} games released (day ${daysIn + 1}). Newest: ${newest ? newest.title : "none"}${adsOn ? " · AdSense on" : ""}`);
