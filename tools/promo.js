#!/usr/bin/env node
/*
 * Make today's YouTube Short (vertical 1080x1920 MP4) automatically.
 *   node tools/promo.js [--slug orbit-leap] [--date 2026-12-20] [--seconds 20] [--budget 150]
 *
 * 1. Picks today's game from release.json (the newest game while new ones are
 *    still dropping, then it rotates through all of them).
 * 2. Opens the game in a headless browser with ?bot=1 and plays TODAY'S DAILY
 *    CHALLENGE level (same seeded level every player gets today, India time).
 *    A search bot replays the level many times, fixing the tap that caused each
 *    crash, until it finds a long run.
 * 3. Records that run frame by frame with a hook text, the site link and an end
 *    card, makes original music + the game's sound effects in code, and joins
 *    everything with ffmpeg.
 * Output in dist/promo/: short.mp4, thumb.jpg, meta.json (title, description, tags).
 * Needs: Playwright (Chromium) and ffmpeg. tools/post.js uploads the result.
 */
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { ROOT, readJSON, args, gameDir } = require("./lib");
const { buildOne } = require("./build");

const a = args();
const rel = readJSON(path.join(ROOT, "release.json"));
const caps = readJSON(path.join(ROOT, "promo", "captions.json"));
const OUT = path.resolve(a.out || path.join(ROOT, "dist", "promo"));
const FPS = 30, SIM = 60, DT = 1 / SIM;
const PLAY_S = Number(a.seconds || 20); // seconds of gameplay before the bot lets go
const BUDGET_S = Number(a.budget || 150); // seconds of search time

// ---- which day / game (India time, same as the daily challenge players get) ----
const istDate = a.date || new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const dayN = Math.max(0, Math.floor((new Date(istDate + "T00:00:00Z") - new Date(rel.startDate + "T00:00:00Z")) / 864e5));
const slug = a.slug || rel.order[dayN % rel.order.length];
const cfg = readJSON(path.join(gameDir(slug), "game.config.json"));
const siteUrl = (rel.siteUrl || "").replace(/\/?$/, "/");
const gameUrl = `${siteUrl}${slug}.html`;
const shortUrl = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
const gc = (caps.games || {})[slug] || { hooks: [cfg.title], caption: cfg.title, tags: [] };
const hook = gc.hooks[dayN % gc.hooks.length];

// How the bot may press, per mechanic: x positions it can tap, hold lengths (frames),
// and stall = frames without scoring that count as failing (keeps the clip lively).
const BOT = {
  "color-sort": { xs: [-100, 100] },
  "float-up": { holds: [4, 8, 14, 22, 32, 45] },
  "orbit-hop": { stall: 100 }, // don't circle one planet for ages
  "fit-bubble": { holds: [6, 10, 14, 18, 22, 26, 30, 36, 42, 50, 60, 72, 86, 100] },
}[cfg.template] || {};

// ---------------- in-page search bot ----------------
// Runs inside the browser. Deterministic: daily seed + fixed 1/60 s steps.
function pageSearch(o) {
  const B = window.__bot, DT = 1 / 60, T = o.target;
  function norm(seq) {
    seq.sort((p, q) => p.f - q.f);
    const out = []; let free = 0;
    for (const t of seq) if (t.f >= free && t.f >= 0 && t.f < T) { out.push(t); free = t.f + t.h + 1; }
    return out;
  }
  function sim(seq) {
    B.begin(); let i = 0, relAt = -1, sc = 0, lastF = 0;
    for (let f = 0; f < T; f++) {
      if (f === relAt) B.release();
      if (i < seq.length && seq[i].f === f) { B.press(seq[i].x); relAt = f + seq[i].h; i++; }
      B.fast(DT);
      if (B.state !== "play") return { f: f, score: B.score };
      // Idling without scoring counts as failing, so the bot keeps the action going.
      if (B.score !== sc) { sc = B.score; lastF = f; } else if (f - lastF > (sc ? o.stall : 240)) return { f: f, score: sc };
    }
    return { f: T, score: B.score };
  }
  const better = (p, q) => p.f > q.f || (p.f === q.f && p.score > q.score);
  const xs = o.xs || [0], holds = o.holds || [3];
  const now = () => performance.now(), t0 = now();
  let cur = { seq: [], r: sim([]) }, best = cur, win = 60, stuck = 0, iters = 0, sims = 1;
  while (best.r.f < T && now() - t0 < o.budgetMs) {
    iters++;
    const F = cur.r.f, cands = [];
    const recent = cur.seq.map((t, i) => i).filter((i) => cur.seq[i].f > F - win * 2);
    for (let k = 1; k <= win; k += (k < 30 ? 1 : 2))
      for (const x of xs) for (const h of holds) cands.push(cur.seq.concat([{ f: F - k, h, x }]));
    for (const i of recent) {
      const t = cur.seq[i];
      cands.push(cur.seq.filter((_, j) => j !== i));
      for (const d of [-12, -8, -5, -3, -2, -1, 1, 2, 3, 5, 8, 12]) cands.push(cur.seq.map((u, j) => j === i ? { f: u.f + d, h: u.h, x: u.x } : u));
      if (holds.length > 1) for (const h of holds) if (h !== t.h) cands.push(cur.seq.map((u, j) => j === i ? { f: u.f, h, x: u.x } : u));
      if (xs.length > 1) for (const x of xs) if (x !== t.x) cands.push(cur.seq.map((u, j) => j === i ? { f: u.f, h: u.h, x } : u));
    }
    let top = null;
    for (const c of cands) {
      const s = norm(c), r = sim(s); sims++;
      if (!top || better(r, top.r) || (r.f === top.r.f && r.score === top.r.score && s.length < top.seq.length)) top = { seq: s, r };
      if (now() - t0 > o.budgetMs) break;
    }
    if (top && better(top.r, cur.r)) { cur = top; stuck = 0; win = 60; }
    else if (++stuck <= 2) win = Math.min(240, win * 2);
    else {
      // Dead end: throw away the last few seconds of taps and try again from there.
      const back = 60 + Math.floor(Math.random() * 300);
      const s = cur.seq.filter((t) => t.f < F - back);
      cur = { seq: s, r: sim(s) }; sims++; stuck = 0; win = 60;
    }
    if (better(cur.r, best.r)) best = cur;
  }
  // Polish: random small edits that keep the full run alive and raise the score (looks more skilful).
  const t1 = now(), rnd = (n) => Math.floor(Math.random() * n), pick = (arr) => arr[rnd(arr.length)];
  while (best.r.f >= T && now() - t1 < o.polishMs) {
    const s = best.seq.map((t) => ({ f: t.f, h: t.h, x: t.x })), m = rnd(4), i = rnd(s.length || 1);
    if (m === 0 || !s.length) s.push({ f: rnd(T), h: pick(holds), x: pick(xs) });
    else if (m === 1) s.splice(i, 1);
    else if (m === 2) s[i].f += rnd(61) - 30;
    else { s[i].h = pick(holds); s[i].x = pick(xs); }
    const n = norm(s), r = sim(n); sims++;
    if (r.f >= T && (r.score > best.r.score || (r.score === best.r.score && n.length <= best.seq.length))) best = { seq: n, r };
  }
  return { seq: best.seq, f: best.r.f, score: best.r.score, iters, sims, ms: now() - t0 };
}

// ---------------- overlay (hook, link, end card) ----------------
function overlayCss(p) {
  return `#promo{position:fixed;inset:0;pointer-events:none;font-family:system-ui,sans-serif;color:#fff;z-index:50}
#promo .hook{position:absolute;top:19%;left:6%;right:6%;text-align:center;font-weight:900;font-size:40px;line-height:1.15;
 padding:14px 10px;border-radius:18px;background:#000a;box-shadow:0 6px 0 ${p.accent || "#6cf"};transition:opacity .3s,transform .3s}
#promo .tag{position:absolute;top:13.5%;left:0;right:0;text-align:center;font-weight:800;font-size:19px;opacity:.95;text-shadow:0 2px 4px #000}
#promo .link{position:absolute;bottom:23%;left:5%;right:5%;text-align:center;font-weight:800;font-size:18px;padding:10px 6px;border-radius:999px;white-space:nowrap;
 background:${p.accent || "#6cf"};color:#000;box-shadow:0 4px 14px #0008}
#promo .end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;text-align:center;
 background:linear-gradient(${p.bgTop || "#0b1026"}ee,${p.bgBottom || "#2b1055"}f5);opacity:0;transition:opacity .4s;padding:0 30px}
#promo .end h1{margin:0;font-size:52px;line-height:1.05}#promo .end .sc{font-size:34px;font-weight:900;background:${p.accent2 || "#fc6"};color:#000;padding:8px 22px;border-radius:999px;box-shadow:0 4px 14px #0008}
#promo .end p{margin:0;font-size:22px;opacity:.95}#promo .end .url{font-weight:900;font-size:24px;background:#fff;color:#000;padding:10px 18px;border-radius:14px}
#mute{display:none!important}`;
}

// ---------------- audio: game sfx + original background loop, written as WAV ----------------
function makeWav(file, seconds, events) {
  const SR = 44100, n = Math.ceil(seconds * SR), buf = new Float32Array(n);
  const add = (t0, dur, fn, vol) => {
    const s0 = Math.floor(t0 * SR), len = Math.floor(dur * SR);
    for (let i = 0; i < len && s0 + i < n; i++) if (s0 + i >= 0) buf[s0 + i] += fn(i / SR, i / len) * vol;
  };
  const osc = { sine: (ph) => Math.sin(2 * Math.PI * ph), square: (ph) => (ph % 1 < 0.5 ? 1 : -1), saw: (ph) => 2 * (ph % 1) - 1,
    tri: (ph) => 1 - 4 * Math.abs((ph % 1) - 0.5) };
  const tone = (t0, f0, dur, type, vol, f1) => {
    let ph = 0; const k = f1 ? Math.log(f1 / f0) / dur : 0;
    add(t0, dur, (t) => { ph += f0 * Math.exp(k * t) / SR; return osc[type](ph) * Math.exp(-5 * t / dur); }, vol);
  };
  // Background: 112 BPM, kick + hat + pentatonic bass/arp (generated, no samples).
  const beat = 60 / 112, notes = [0, 3, 5, 7, 10, 12, 10, 7], base = 110;
  for (let b = 0, t = 0; t < seconds; b++, t = b * beat) {
    add(t, 0.18, (x) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-x * 30)) * x) * Math.exp(-x * 18), 0.32);
    add(t + beat / 2, 0.05, () => (Math.random() * 2 - 1), 0.05);
    tone(t, base * Math.pow(2, notes[(b >> 1) % 8] / 12) / 2, beat * 0.9, "tri", 0.12);
    tone(t + beat / 2, base * 2 * Math.pow(2, notes[(b * 3) % 8] / 12), beat * 0.4, "sine", 0.05);
  }
  for (const [t, name, k] of events) {
    if (name === "tap") tone(t, 300, 0.12, "tri", 0.22, 600);
    else if (name === "point") tone(t, 440 * Math.pow(1.06, Math.min(k || 0, 24)), 0.16, "sine", 0.3);
    else if (name === "star") { tone(t, 880, 0.08, "square", 0.08); tone(t + 0.06, 1320, 0.1, "square", 0.07); }
    else if (name === "die") tone(t, 220, 0.5, "saw", 0.22, 50);
  }
  const fade = SR * 1.2;
  for (let i = 0; i < fade; i++) buf[n - 1 - i] *= i / fade;
  const pcm = Buffer.alloc(44 + n * 2);
  pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + n * 2, 4); pcm.write("WAVEfmt ", 8); pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(1, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 2, 28);
  pcm.writeUInt16LE(2, 32); pcm.writeUInt16LE(16, 34); pcm.write("data", 36); pcm.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) pcm.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(Math.tanh(buf[i] * 1.2) * 30000))), 44 + i * 2);
  fs.writeFileSync(file, pcm);
}

async function main() {
  let chromium;
  try { ({ chromium } = require("playwright")); } catch (e) { console.error("Playwright missing: npm i --no-save playwright && npx playwright install --with-deps chromium"); process.exit(1); }
  fs.rmSync(OUT, { recursive: true, force: true });
  const gameOut = path.join(OUT, "game");
  buildOne(slug, "web", { outDir: gameOut, noZip: true });
  console.log(`Day ${dayN + 1} (${istDate} IST): ${cfg.title} [${cfg.template}] · hook "${hook}"`);

  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2, timezoneId: "Asia/Kolkata" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("page error:", e.message));
  await page.clock.setFixedTime(new Date(istDate + "T12:00:00+05:30")); // daily-challenge seed = this date
  await page.goto("file://" + path.join(gameOut, "index.html") + "?bot=1");
  await page.waitForFunction(() => !!window.__bot);

  // 1) search for a long run on today's daily level
  const target = PLAY_S * 60;
  const found = await page.evaluate(pageSearch, { target, xs: BOT.xs, holds: BOT.holds, stall: BOT.stall || 240, budgetMs: BUDGET_S * 1000, polishMs: Number(a.polish || 25) * 1000 });
  console.log(`Bot: survived ${(found.f / 60).toFixed(1)}s of ${PLAY_S}s, score ${found.score}, ${found.seq.length} taps (${found.sims} replays in ${(found.ms / 1000).toFixed(0)}s)`);

  if (a["search-only"]) { await browser.close(); return; }

  // 2) record it: hook (0-2.6s) -> gameplay -> crash -> end card (3.5s)
  const tailMax = 2 * 60; // after the bot stops, wait up to 2s for the crash
  await page.addStyleTag({ content: overlayCss(cfg.palette || {}) });
  await page.evaluate(({ hook, title, url }) => {
    const d = document.createElement("div"); d.id = "promo";
    d.innerHTML = `<div class="tag"></div><div class="hook"></div><div class="link"></div><div class="end"><h1></h1><div class="sc"></div>
<p>Same level for everyone today.<br>Tap <b>Daily challenge</b> and post your score 👇</p><div class="url"></div><p>🎮 Free · no download · a new game every day</p></div>`;
    d.querySelector(".hook").textContent = hook; d.querySelector(".tag").textContent = `🎯 ${title} · Today's daily challenge`;
    d.querySelector(".link").textContent = `▶ Play free: ${url}`; d.querySelector(".end h1").textContent = title;
    d.querySelector(".end .url").textContent = url;
    document.body.appendChild(d);
  }, { hook, title: cfg.title, url: shortUrl });
  await page.evaluate(() => window.__bot.begin());

  const framesDir = path.join(OUT, "frames"); fs.mkdirSync(framesDir, { recursive: true });
  const seq = found.seq; let ti = 0, relAt = -1, simF = 0, vf = 0, deadAt = -1, endAt = -1, finalScore = 0;
  const END_FRAMES = Math.round(3.5 * FPS);
  for (;;) {
    for (let s = 0; s < SIM / FPS; s++) {
      if (simF === relAt) await page.evaluate(() => window.__bot.release());
      if (ti < seq.length && seq[ti].f === simF) { await page.evaluate((x) => window.__bot.press(x), seq[ti].x); relAt = simF + seq[ti].h; ti++; }
      await page.evaluate((dt) => window.__bot.step(dt), DT); simF++;
    }
    const st = await page.evaluate(() => { window.__bot.render(); return { state: window.__bot.state, score: window.__bot.score }; });
    if (deadAt < 0 && st.state !== "play") deadAt = vf;
    if (endAt < 0 && ((deadAt >= 0 && vf - deadAt >= Math.round(1.1 * FPS)) || simF >= target + tailMax)) {
      endAt = vf; finalScore = st.score;
      await page.evaluate((score) => { const e = document.querySelector("#promo .end"); e.querySelector(".sc").textContent = `Score to beat: ${score}`; e.style.opacity = 1; document.querySelector("#promo .link").style.opacity = 0; }, finalScore);
    }
    if (vf === Math.round(2.6 * FPS)) await page.evaluate(() => { const h = document.querySelector("#promo .hook"); h.style.opacity = 0; h.style.transform = "scale(.9)"; });
    await page.screenshot({ path: path.join(framesDir, `f${String(vf).padStart(5, "0")}.jpg`), type: "jpeg", quality: 88 });
    vf++;
    if (endAt >= 0 && vf - endAt >= END_FRAMES) break;
    if (vf > 75 * FPS) break; // safety
  }
  const events = (await page.evaluate(() => window.__bot.log)).map(([f, n, k]) => [f / SIM, n, k]);
  await browser.close();

  const seconds = vf / FPS;
  makeWav(path.join(OUT, "audio.wav"), seconds, events);
  await run("ffmpeg", ["-y", "-loglevel", "error", "-framerate", String(FPS), "-i", path.join(framesDir, "f%05d.jpg"), "-i", path.join(OUT, "audio.wav"),
    "-c:v", "libx264", "-preset", "medium", "-crf", "21", "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", path.join(OUT, "short.mp4")]);
  // thumbnail: a gameplay frame at ~40% of the run
  const thumbF = Math.max(FPS * 3, Math.round((deadAt < 0 ? endAt : deadAt) * 0.6));
  fs.copyFileSync(path.join(framesDir, `f${String(Math.min(thumbF, vf - 1)).padStart(5, "0")}.jpg`), path.join(OUT, "thumb.jpg"));
  fs.rmSync(framesDir, { recursive: true, force: true });

  const score = finalScore;
  const tags = [...new Set([...(gc.tags || []), ...(caps.common || [])])];
  const titles = [
    `${cfg.title}: today's daily challenge. Can you beat ${score}? 🎯 #shorts`,
    `Score to beat: ${score} 👀 ${cfg.title} daily challenge #shorts`,
    `${hook} | ${cfg.title} #shorts`,
  ];
  const meta = {
    date: istDate, day: dayN + 1, slug, game: cfg.title, score, seconds: +seconds.toFixed(1), gameUrl, siteUrl,
    title: titles[dayN % titles.length].slice(0, 100),
    description: [
      gc.caption,
      ``,
      `▶ Play free in your browser, no download: ${gameUrl}`,
      `🎯 Today's daily challenge is the same level for everyone. Score to beat: ${score}. Tap "Daily challenge" and comment your score!`,
      `🔔 A new free game every day: ${siteUrl}`,
      ``,
      `Gameplay of today's level, recorded automatically. Game, art, music and sounds are original.`,
      ``,
      tags.map((t) => "#" + t).join(" "),
    ].join("\n"),
    tags,
    caption: `🎮 ${cfg.title}: today's daily challenge\n${hook}\nScore to beat: ${score} 🎯\n\n▶ Play free: ${gameUrl}`,
    bot: { survivedSeconds: +(found.f / 60).toFixed(1), taps: found.seq.length, replays: found.sims },
  };
  fs.writeFileSync(path.join(OUT, "meta.json"), JSON.stringify(meta, null, 2));
  console.log(`✓ ${path.relative(ROOT, path.join(OUT, "short.mp4"))} (${seconds.toFixed(1)}s, ${(fs.statSync(path.join(OUT, "short.mp4")).size / 1048576).toFixed(1)} MB) · "${meta.title}"`);
}

function run(cmd, argv) {
  return new Promise((res, rej) => {
    const p = spawn(cmd, argv, { stdio: "inherit" });
    p.on("error", rej); p.on("close", (c) => (c === 0 ? res() : rej(new Error(`${cmd} exited ${c}`))));
  });
}

main().catch((e) => { console.error(e); process.exit(1); });
