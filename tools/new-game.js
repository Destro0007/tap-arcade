#!/usr/bin/env node
/*
 * Create games from templates.
 *   node tools/new-game.js "Neon Orbit" --template orbit-hop [--theme Neon] [--author "Your Name"]
 *   node tools/new-game.js --plan games.plan.json      (creates every game in the plan)
 *   node tools/new-game.js --list                      (shows templates and themes)
 * Writes games/<slug>/game.config.json. Edit it to fine-tune, then build.
 *
 * Each template is a different mechanic. A new colour theme on the same
 * template is a VARIANT: fine for your own hub, but portals reject
 * near-identical copies, so submit one game per template to portals.
 */
const fs = require("fs");
const path = require("path");
const { ROOT, readJSON, writeJSON, slugify, args, gameDir } = require("./lib");

const templates = () => fs.readdirSync(path.join(ROOT, "templates")).filter((d) => !d.startsWith("_"));
const themes = () => readJSON(path.join(ROOT, "templates", "_shell", "themes.json")).themes;

function newGame(title, opts = {}) {
  const template = opts.template || readJSON(path.join(ROOT, "templates", "orbit-hop", "template.json")).name;
  if (!templates().includes(template)) throw new Error(`No template "${template}". Have: ${templates().join(", ")}`);
  const list = themes();
  const theme = (opts.theme && list.find((x) => x.name.toLowerCase() === String(opts.theme).toLowerCase()))
    || list[Math.floor(Math.random() * list.length)];
  const slug = opts.slug || slugify(title);
  const dir = gameDir(slug);
  if (fs.existsSync(path.join(dir, "game.config.json")) && !opts.force)
    throw new Error(`games/${slug} already exists (use --force to overwrite)`);
  const cfg = {
    title, template, theme: theme.name,
    author: opts.author || "Your Name",
    tagline: opts.tagline || "",
    palette: theme.palette,
    difficulty: {},
    ads: { interstitialEveryNRuns: 3, minSecondsBetween: 60 },
    sfx: {},
    portals: { gamedistribution: { gameId: "" } },
    notes: "difficulty: override any number from the template's mode.js defaults. tagline empty = template default. sfx is filled by tools/fetch-assets.js.",
  };
  writeJSON(path.join(dir, "game.config.json"), cfg);
  if (!fs.existsSync(path.join(dir, "assets.json"))) writeJSON(path.join(dir, "assets.json"), []);
  return { slug, cfg };
}

if (require.main === module) {
  const a = args();
  if (a.list) {
    console.log("Templates:"); for (const t of templates()) console.log(`  ${t.padEnd(14)} ${readJSON(path.join(ROOT, "templates", t, "template.json")).description}`);
    console.log("Themes:   " + themes().map((t) => t.name).join(", "));
  } else if (a.plan) {
    for (const g of readJSON(path.resolve(a.plan))) {
      try { const { slug } = newGame(g.title, { ...a, ...g }); console.log(`created games/${slug} (${g.template}, ${g.theme})`); }
      catch (e) { console.log("skip: " + e.message); }
    }
  } else if (a._[0]) {
    const { slug, cfg } = newGame(a._[0], a);
    console.log(`Created games/${slug} (template ${cfg.template}, theme ${cfg.theme})`);
    console.log(`Next: node tools/serve.js   then open http://localhost:8080/${slug}/`);
  } else console.log('Usage: node tools/new-game.js "Title" --template orbit-hop [--theme Neon] | --plan games.plan.json | --list');
}
module.exports = { newGame };
