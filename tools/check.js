// Pre-submission checks based on the portals' published requirements.
const fs = require("fs");
const path = require("path");
const { listFiles } = require("./zip");

const ALLOWED_HOSTS = ["sdk.crazygames.com", "game-cdn.poki.com", "html5.api.gamedistribution.com"];

function check(dir, portal) {
  const problems = [];
  const files = listFiles(dir);
  const total = files.reduce((s, f) => s + fs.statSync(path.join(dir, f)).size, 0);
  if (!files.includes("index.html")) problems.push("index.html missing at the root");
  if (files.length > 1500) problems.push(`${files.length} files (CrazyGames limit is 1500)`);
  if (total > 50 * 1024 * 1024) problems.push(`${(total / 1048576).toFixed(1)} MB (keep it under 50 MB; under 5 MB is better for load time)`);
  for (const f of files.filter((f) => /\.(html|js|css)$/.test(f))) {
    const text = fs.readFileSync(path.join(dir, f), "utf8");
    for (const m of text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      const host = m[1].toLowerCase();
      if (!ALLOWED_HOSTS.includes(host)) problems.push(`${f}: external URL ${m[0]} (portals block outside requests)`);
    }
  }
  if (portal === "gamedistribution") {
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    if (html.includes("REPLACE_WITH_GD_GAME_ID")) problems.push('GameDistribution gameId not set: put it in game.config.json -> portals.gamedistribution.gameId');
  }
  const credits = path.join(dir, "CREDITS.md");
  if (fs.existsSync(credits) && /UNKNOWN LICENSE/.test(fs.readFileSync(credits, "utf8")))
    problems.push("an asset has no license recorded (see CREDITS.md)");
  return [...new Set(problems)];
}
module.exports = { check };
