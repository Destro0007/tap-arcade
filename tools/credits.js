// Builds CREDITS.md from games/<slug>/assets.json (written by fetch-assets.js).
const fs = require("fs");
const path = require("path");
const { readJSON, gameDir } = require("./lib");

function writeCredits(slug, outFile) {
  const cfg = readJSON(path.join(gameDir(slug), "game.config.json"));
  const manifest = path.join(gameDir(slug), "assets.json");
  const assets = fs.existsSync(manifest) ? readJSON(manifest) : [];
  const lines = [
    `# ${cfg.title}: credits and licenses`, "",
    `Code, graphics (drawn in code) and default sounds (synthesised in code): original work by ${cfg.author || "the developer"}.`, "",
  ];
  if (assets.length) {
    lines.push("## Third-party assets", "", "| File | Title | Author | License | Source |", "|---|---|---|---|---|");
    for (const a of assets)
      lines.push(`| ${a.file} | ${a.title || ""} | ${a.author || ""} | ${a.license || "UNKNOWN LICENSE"} | ${a.source || ""} |`);
    lines.push("", "CC0 assets need no attribution; they are listed anyway so the origin of every file is on record.");
  } else lines.push("No third-party assets are used.");
  fs.writeFileSync(outFile, lines.join("\n") + "\n");
}
module.exports = { writeCredits };
