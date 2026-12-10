#!/usr/bin/env node
/*
 * Post today's Short (made by tools/promo.js) everywhere you set up. Free APIs only.
 *   node tools/post.js [--dir dist/promo] [--dry]
 * Each place is skipped when its secrets are missing, so add them one at a time.
 *
 *   YouTube Shorts   YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN   (YouTube Data API, free; uploads have their
 *                    own quota of 100 a day, we use 1). Optional variable YT_PRIVACY=public|unlisted|private
 *   Telegram channel TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID (e.g. @yourchannel; the bot must be an admin there)
 *   Discord          DISCORD_WEBHOOK_URL (a channel in YOUR server: Channel settings -> Integrations -> Webhooks)
 *
 * Setup steps for a phone: promo/SETUP.md
 */
const fs = require("fs");
const path = require("path");
const { ROOT, args } = require("./lib");

const a = args();
const DIR = path.resolve(a.dir || path.join(ROOT, "dist", "promo"));
const env = process.env;
const meta = JSON.parse(fs.readFileSync(path.join(DIR, "meta.json"), "utf8"));
const video = fs.readFileSync(path.join(DIR, "short.mp4"));
const results = [];

async function check(res, what) {
  if (res.ok) return res;
  throw new Error(`${what}: HTTP ${res.status} ${(await res.text()).slice(0, 500)}`);
}

async function youtube() {
  const tok = await check(await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.YT_CLIENT_ID, client_secret: env.YT_CLIENT_SECRET, refresh_token: env.YT_REFRESH_TOKEN, grant_type: "refresh_token" }),
  }), "YouTube sign-in (check YT_CLIENT_ID / YT_CLIENT_SECRET / YT_REFRESH_TOKEN)").then((r) => r.json());
  const auth = { authorization: `Bearer ${tok.access_token}` };
  const body = {
    snippet: { title: meta.title, description: meta.description, tags: meta.tags, categoryId: "20", defaultLanguage: "en", defaultAudioLanguage: "en" },
    status: { privacyStatus: env.YT_PRIVACY || "public", selfDeclaredMadeForKids: false, containsSyntheticMedia: false, embeddable: true },
  };
  const start = await check(await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
    method: "POST",
    headers: { ...auth, "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "video/mp4", "x-upload-content-length": String(video.length) },
    body: JSON.stringify(body),
  }), "YouTube upload start");
  const up = await check(await fetch(start.headers.get("location"), {
    method: "PUT", headers: { ...auth, "content-type": "video/mp4" }, body: video,
  }), "YouTube upload").then((r) => r.json());
  const url = `https://youtube.com/shorts/${up.id}`;
  const st = up.status || {};
  let note = `privacy: ${st.privacyStatus}`;
  if (st.privacyStatus === "private" && (env.YT_PRIVACY || "public") !== "private")
    note += " ⚠️ YouTube kept it private (see promo/SETUP.md, Troubleshooting)";
  return { url, note };
}

async function telegram(ytUrl) {
  const form = new FormData();
  form.append("chat_id", env.TELEGRAM_CHAT_ID);
  form.append("caption", (meta.caption + (ytUrl ? `\n📺 ${ytUrl}` : "")).slice(0, 1024));
  form.append("supports_streaming", "true");
  form.append("width", "1080"); form.append("height", "1920"); form.append("duration", String(Math.round(meta.seconds)));
  form.append("video", new Blob([video], { type: "video/mp4" }), `${meta.slug}-${meta.date}.mp4`);
  const r = await check(await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendVideo`, { method: "POST", body: form }), "Telegram").then((r) => r.json());
  const chat = r.result && r.result.chat;
  return { url: chat && chat.username ? `https://t.me/${chat.username}/${r.result.message_id}` : "(sent)" };
}

async function discord(ytUrl) {
  const content = `${meta.caption}${ytUrl ? `\n📺 ${ytUrl}` : ""}`.slice(0, 2000);
  const form = new FormData();
  form.append("payload_json", JSON.stringify({ content, allowed_mentions: { parse: [] } }));
  if (!ytUrl && video.length < 9.5 * 1048576) form.append("files[0]", new Blob([video], { type: "video/mp4" }), `${meta.slug}.mp4`);
  await check(await fetch(env.DISCORD_WEBHOOK_URL + "?wait=true", { method: "POST", body: form }), "Discord");
  return { url: "(sent)" };
}

async function step(name, need, fn) {
  if (!need.every((k) => env[k])) { results.push({ name, status: "skipped", note: `add secret(s) ${need.filter((k) => !env[k]).join(", ")} to turn on` }); return null; }
  if (a.dry) { results.push({ name, status: "dry run" }); return null; }
  try { const r = await fn(); results.push({ name, status: "✅ posted", ...r }); return r; }
  catch (e) { results.push({ name, status: "❌ failed", note: e.message }); return null; }
}

(async () => {
  console.log(`Posting: ${meta.title} (${(video.length / 1048576).toFixed(1)} MB)`);
  const yt = await step("YouTube Shorts", ["YT_CLIENT_ID", "YT_CLIENT_SECRET", "YT_REFRESH_TOKEN"], youtube);
  const ytUrl = yt && yt.url;
  await step("Telegram", ["TELEGRAM_BOT_TOKEN", "TELEGRAM_CHAT_ID"], () => telegram(ytUrl));
  await step("Discord", ["DISCORD_WEBHOOK_URL"], () => discord(ytUrl));

  const lines = [`### ${meta.title}`, "", `Score to beat: **${meta.score}** · ${meta.seconds}s · ${meta.gameUrl}`, "", "| Where | Result | Link / note |", "|---|---|---|",
    ...results.map((r) => `| ${r.name} | ${r.status} | ${[r.url, r.note].filter(Boolean).join(" · ").replace(/\|/g, "/")} |`)];
  console.log(lines.join("\n"));
  if (env.GITHUB_STEP_SUMMARY) fs.appendFileSync(env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
  fs.writeFileSync(path.join(DIR, "posted.json"), JSON.stringify(results, null, 2));
  if (results.some((r) => r.status.includes("failed"))) process.exit(1);
})();
