#!/usr/bin/env node
/*
 * Add free sounds/images to a game WITH license tracking.
 * Every file is recorded in games/<slug>/assets.json and appears in CREDITS.md.
 * Only CC0 (public domain) is accepted by default; add --allow-by to also accept
 * CC-BY (then the credit line in CREDITS.md is REQUIRED, keep it in the game page).
 *
 * 1) Freesound search (free API key from https://freesound.org/apiv2/apply):
 *    FREESOUND_API_KEY=xxxx node tools/fetch-assets.js orbit-leap --freesound "jump boing" --as tap
 *    -> downloads the best short CC0 match to games/orbit-leap/assets/sfx/tap.ogg
 *       and sets "sfx.tap" in game.config.json (the shell plays it instead of the synth sound)
 *    Sound names the games use: tap, point, star, die
 *
 * 2) A direct file URL (e.g. from Kenney.nl or OpenGameArt, after you checked the page says CC0):
 *    node tools/fetch-assets.js orbit-leap --url https://.../file.ogg --as die \
 *         --license CC0 --author Kenney --source https://kenney.nl/assets/... --title "Impact sounds"
 *
 * 3) A file you already downloaded (e.g. from a Kenney zip; its License.txt says CC0):
 *    node tools/fetch-assets.js orbit-leap --file ./Downloads/kenney/jump1.ogg --as tap --license CC0 --author Kenney --source https://kenney.nl/assets/...
 *
 * List what a game uses:  node tools/fetch-assets.js orbit-leap --show
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { readJSON, writeJSON, args, gameDir } = require("./lib");

const CC0 = /^(cc0|cc0-1\.0|public domain|creative commons 0)$|publicdomain\/zero/i;
const CCBY = /^cc-by(-[34]\.0)?$|creativecommons\.org\/licenses\/by\/[34]\.0|^attribution( [34]\.0)?$/i;
const SOUND_NAMES = ["tap", "point", "star", "die"];

function licenseOk(lic, allowBy) {
  if (!lic) return false;
  if (CC0.test(lic.trim())) return "CC0-1.0";
  if (allowBy && CCBY.test(lic.trim())) return "CC-BY";
  return false;
}

async function download(url, dest) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`download failed ${r.status} ${url}`);
  const buf = Buffer.from(await r.arrayBuffer());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, buf);
  return buf;
}

function record(slug, entry, as, kind) {
  const dir = gameDir(slug);
  const manifestPath = path.join(dir, "assets.json");
  const list = fs.existsSync(manifestPath) ? readJSON(manifestPath) : [];
  const kept = list.filter((x) => x.file !== entry.file);
  kept.push(entry);
  writeJSON(manifestPath, kept);
  if (kind === "sfx" && as) {
    const cfgPath = path.join(dir, "game.config.json");
    const cfg = readJSON(cfgPath);
    cfg.sfx = { ...(cfg.sfx || {}), [as]: entry.file };
    writeJSON(cfgPath, cfg);
  }
  console.log(`added ${entry.file}  [${entry.license}] by ${entry.author}  <- ${entry.source}`);
}

async function main() {
  const a = args();
  const slug = a._[0];
  if (!slug || !fs.existsSync(path.join(gameDir(slug), "game.config.json"))) {
    console.log("Usage: node tools/fetch-assets.js <game-slug> --freesound <query> --as tap | --url <url> ... | --file <path> ... | --show");
    process.exit(1);
  }
  if (a.show) { console.log(JSON.stringify(readJSON(path.join(gameDir(slug), "assets.json")), null, 2)); return; }
  const as = a.as && String(a.as);
  if (as && !SOUND_NAMES.includes(as) && !a.image) console.log(`note: "${as}" is not one of the game's sound names (${SOUND_NAMES.join(", ")}); it will be stored but not played automatically.`);

  if (a.freesound) {
    const key = process.env.FREESOUND_API_KEY;
    if (!key) throw new Error("Set FREESOUND_API_KEY (free at https://freesound.org/apiv2/apply)");
    const q = new URLSearchParams({
      query: String(a.freesound), filter: 'license:"Creative Commons 0" duration:[0 TO 3]',
      fields: "id,name,username,license,previews,url,duration", sort: "rating_desc", page_size: "10", token: key,
    });
    const r = await fetch("https://freesound.org/apiv2/search/text/?" + q);
    if (!r.ok) throw new Error("Freesound search failed: " + r.status);
    const hits = (await r.json()).results || [];
    const pick = hits.find((h) => licenseOk(h.license, false));
    if (!pick) throw new Error("No CC0 result for that search. Try other words.");
    const file = `assets/sfx/${as || "sound-" + pick.id}.ogg`;
    const buf = await download(pick.previews["preview-hq-ogg"], path.join(gameDir(slug), file));
    return record(slug, { file, title: pick.name, author: pick.username, license: "CC0-1.0", source: pick.url,
      sha256: crypto.createHash("sha256").update(buf).digest("hex"), added: new Date().toISOString().slice(0, 10) }, as, "sfx");
  }

  if (a.url || a.file) {
    const lic = licenseOk(String(a.license || ""), !!a["allow-by"]);
    if (!lic) throw new Error(`License "${a.license || "(none)"}" not accepted. Use --license CC0 (check the source page first), or --allow-by for CC-BY.`);
    if (!a.source) throw new Error("--source <page where the license is stated> is required, so you can prove the license later");
    const src = String(a.url || a.file);
    const ext = path.extname(src.split("?")[0]) || ".bin";
    const kind = a.image ? "img" : "sfx";
    const file = `assets/${kind}/${as || path.basename(src.split("?")[0], ext)}${ext}`;
    const dest = path.join(gameDir(slug), file);
    let buf;
    if (a.url) buf = await download(src, dest);
    else { fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.copyFileSync(src, dest); buf = fs.readFileSync(dest); }
    return record(slug, { file, title: a.title || path.basename(src), author: a.author || "unknown", license: lic,
      source: String(a.source), sha256: crypto.createHash("sha256").update(buf).digest("hex"), added: new Date().toISOString().slice(0, 10) }, as, kind);
  }
  console.log("Nothing to do. See the header of this file for examples.");
}
main().catch((e) => { console.error("error: " + e.message); process.exit(1); });
