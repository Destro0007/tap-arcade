#!/usr/bin/env node
/*
 * Build a game for one or more portals and zip each build.
 *   node tools/build.js <slug>            -> all portals
 *   node tools/build.js <slug> --portals poki,crazygames
 *   node tools/build.js --all
 * Output: dist/<slug>/<portal>/ (folder) and dist/zips/<slug>-<portal>.zip
 */
const fs = require("fs");
const path = require("path");
const { ROOT, readJSON, copyDir, args, gameDir, listGames } = require("./lib");
const { zipDir } = require("./zip");
const { check } = require("./check");
const { writeCredits } = require("./credits");

const PORTALS = {
  crazygames: { sdk: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>' },
  poki: { sdk: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>' },
  gamedistribution: {
    sdk: (cfg) => {
      const id = ((cfg.portals || {}).gamedistribution || {}).gameId || "REPLACE_WITH_GD_GAME_ID";
      return `<script>window.GD_OPTIONS={gameId:${JSON.stringify(id)},onEvent:function(e){window.__gdEvent&&window.__gdEvent(e);}};</script>
<script>(function(d,s,id){var js,fjs=d.getElementsByTagName(s)[0];if(d.getElementById(id))return;js=d.createElement(s);js.id=id;js.src='https://html5.api.gamedistribution.com/main.min.js';fjs.parentNode.insertBefore(js,fjs);}(document,'script','gamedistribution-jssdk'));</script>`;
    },
  },
  web: { sdk: "" },   // itch.io, your own hub (no ads)
  mock: { sdk: "" },  // fake ads for local testing
};

function buildOne(slug, portal, opts = {}) {
  const gdir = gameDir(slug);
  const cfg = readJSON(path.join(gdir, "game.config.json"));
  const tdir = path.join(ROOT, "templates", cfg.template || "orbit-hop");
  const out = opts.outDir || path.join(ROOT, "dist", slug, portal);
  fs.rmSync(out, { recursive: true, force: true });
  copyDir(path.join(ROOT, "templates", "_shell"), out);
  fs.rmSync(path.join(out, "themes.json"), { force: true });
  fs.copyFileSync(path.join(tdir, "mode.js"), path.join(out, "mode.js"));
  copyDir(path.join(gdir, "assets"), path.join(out, "assets"));
  fs.copyFileSync(path.join(ROOT, "shared", "ads.js"), path.join(out, "ads.js"));

  const runtimeCfg = { ...cfg, slug };
  delete runtimeCfg.portals; delete runtimeCfg.notes;
  if (!runtimeCfg.tagline) delete runtimeCfg.tagline;
  fs.writeFileSync(path.join(out, "config.js"),
    `window.__PORTAL__=${JSON.stringify(portal)};\nwindow.GAME_CONFIG=${JSON.stringify(runtimeCfg, null, 1)};\n`);

  const p = PORTALS[portal];
  if (!p) throw new Error(`Unknown portal "${portal}". Use: ${Object.keys(PORTALS).join(", ")}`);
  const sdk = typeof p.sdk === "function" ? p.sdk(cfg) : p.sdk;
  const htmlPath = path.join(out, "index.html");
  let html = fs.readFileSync(htmlPath, "utf8")
    .replace("<!--PORTAL_SDK-->", sdk)
    .replace(/{{TITLE}}/g, cfg.title.replace(/</g, "&lt;"));
  fs.writeFileSync(htmlPath, html);
  writeCredits(slug, path.join(out, "CREDITS.md"));

  const problems = check(out, portal);
  if (!opts.noZip) zipDir(out, path.join(ROOT, "dist", "zips", `${slug}-${portal}.zip`));
  return problems;
}

if (require.main === module) {
  const a = args();
  const slugs = a.all ? listGames() : a._;
  if (!slugs.length) { console.log("Usage: node tools/build.js <slug> [--portals a,b] | --all"); process.exit(1); }
  const portals = (a.portals || "crazygames,poki,gamedistribution,web").split(",");
  let bad = 0;
  for (const slug of slugs) for (const portal of portals) {
    const problems = buildOne(slug, portal);
    const status = problems.length ? "WARN" : "ok";
    console.log(`${status.padEnd(4)} ${slug} -> ${portal}  (dist/zips/${slug}-${portal}.zip)`);
    problems.forEach((m) => console.log("      - " + m));
    bad += problems.length;
  }
  if (bad) console.log(`\n${bad} warning(s). Fix them before submitting.`);
}
module.exports = { buildOne, PORTALS };
