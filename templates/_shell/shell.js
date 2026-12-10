/*
 * shell.js: everything the 10 games share.
 * Menus, game over, revive via rewarded ad, interstitial pacing, mute, audio,
 * daily challenge (same seeded level for everyone each day), daily streak,
 * colour unlocks paid with stars, particles, screen shake, cover-image mode.
 *
 * A game is a "mode" (mode.js) that sets window.GameMode = {
 *   defaults: {...difficulty numbers...},
 *   reset(api)            new run
 *   update(dt, api)       only while playing
 *   idle(dt, api)         optional, animate behind the menu
 *   draw(ctx, api)        world coordinates: (0,0) is the screen centre,
 *                         api.halfW/api.halfH are the visible half sizes,
 *                         api.cam.x/y is subtracted for you
 *   down(x, y, api)       press (world coords) ; up(api) release (optional)
 *   revive(api)           put the player back in a safe spot after a rewarded ad
 * }
 * and calls api.addScore(n), api.star(x, y), api.die(), api.sfx(name), api.burst(...).
 */
(function () {
  "use strict";
  var C = window.GAME_CONFIG || {};
  var P = C.palette || {};
  var M = window.GameMode;
  var D = Object.assign({}, M.defaults || {}, C.difficulty || {});
  var SLUG = C.slug || "game";
  var COL_W = 400, VIEW_H = 640;
  // ?bot=1: driven frame by frame by tools/promo.js to record gameplay clips. Sounds are logged, not played.
  var BOT = /[?&]bot=1/.test(location.search) ? { log: [], frame: 0 } : null;

  function $(id) { return document.getElementById(id); }
  function load(k, d) { try { var v = localStorage.getItem(SLUG + ":" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(SLUG + ":" + k, JSON.stringify(v)); } catch (e) {} }
  var store = {
    best: load("best", 0), stars: load("stars", 0), muted: load("muted", false), skin: load("skin", 0),
    streak: load("streak", 0), name: load("name", ""), lastDaily: load("lastDaily", ""), dailyBest: load("dailyBest", { day: "", score: 0 }),
  };

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function dayStr(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function today() { return dayStr(new Date()); }
  function yesterday() { return dayStr(new Date(Date.now() - 864e5)); }

  // ---------- viral: "beat my score" links (only on your own site; portals forbid outside links) ----------
  var canShare = window.__PORTAL__ === "web" || window.__PORTAL__ === "mock";
  var qs = location.search;
  var beat = +((/[?&]beat=(\d{1,5})/.exec(qs) || [])[1] || 0);
  var from = decodeURIComponent((/[?&]from=([^&]{1,40})/.exec(qs) || [])[1] || "").replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, 16);
  function pageUrl() {
    var href = location.href;
    try { if (window.top !== window && window.top.location.href) href = window.top.location.href; } catch (e) {}
    return href.split("?")[0].split("#")[0];
  }
  function shareText() {
    var title = C.title || "this game";
    if (daily) return title + " daily challenge " + today() + ": " + score + " points 🔥" + store.streak + "\nCan you beat it? ";
    return "I scored " + score + " in " + title + "! 🏆 Can you beat me? ";
  }
  function doShare() {
    var url = pageUrl() + "?beat=" + score + (store.name ? "&from=" + encodeURIComponent(store.name) : "");
    var text = shareText();
    var msg = $("shareMsg");
    function fallback() {
      var full = text + url;
      var done = function () { msg.textContent = "Copied! Paste it in WhatsApp, Instagram or anywhere."; msg.classList.remove("hidden"); };
      try { navigator.clipboard.writeText(full).then(done, function () { msg.textContent = full; msg.classList.remove("hidden"); }); }
      catch (e) { msg.textContent = full; msg.classList.remove("hidden"); }
    }
    if (navigator.share) navigator.share({ title: C.title, text: text, url: url }).catch(function (e) { if (e && e.name !== "AbortError") fallback(); });
    else fallback();
  }

  // ---------- audio ----------
  var AC = null, master = null, samples = {};
  function audioInit() {
    if (AC || BOT) return;
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain(); master.connect(AC.destination); applyVolume();
      var list = C.sfx || {};
      Object.keys(list).forEach(function (name) {
        fetch(list[name]).then(function (r) { return r.arrayBuffer(); })
          .then(function (b) { return AC.decodeAudioData(b); })
          .then(function (buf) { samples[name] = buf; }).catch(function () {});
      });
    } catch (e) { AC = null; }
  }
  var adPaused = false;
  function applyVolume() { if (master) master.gain.value = (store.muted || adPaused || document.hidden) ? 0 : 0.5; }
  function tone(freq, dur, type, vol, slide) {
    var t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol || 0.3, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur);
  }
  // Sound names every mode can use: tap, point, star, die
  function sfx(name, n) {
    if (BOT) { BOT.log.push([BOT.frame, name, n || 0]); return; }
    if (!AC || store.muted) return;
    try {
      if (samples[name]) {
        var s = AC.createBufferSource(); s.buffer = samples[name];
        if (n) s.playbackRate.value = Math.min(2, 1 + n * 0.04);
        s.connect(master); s.start(); return;
      }
      if (name === "tap") tone(300, 0.12, "triangle", 0.22, 600);
      else if (name === "point") tone(440 * Math.pow(1.06, Math.min(n || 0, 24)), 0.16, "sine", 0.28);
      else if (name === "star") { tone(880, 0.08, "square", 0.1); setTimeout(function () { tone(1320, 0.1, "square", 0.08); }, 60); }
      else if (name === "die") tone(220, 0.5, "sawtooth", 0.2, 50);
    } catch (e) {}
  }
  function setMuted(m) { store.muted = m; save("muted", m); applyVolume(); $("mute").textContent = m ? "🔇" : "🔊"; }
  Ads.onPause = function () { adPaused = true; applyVolume(); };
  Ads.onResume = function () { adPaused = false; applyVolume(); last = 0; };

  // ---------- canvas ----------
  var cv = $("c"), ctx = cv.getContext("2d");
  var W = 0, H = 0, DPR = 1, scale = 1;
  var coverMode = /[?&]cover=(\d+)x(\d+)/.exec(location.search);
  function resize() {
    DPR = coverMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    W = coverMode ? +coverMode[1] : window.innerWidth;
    H = coverMode ? +coverMode[2] : window.innerHeight;
    cv.width = W * DPR; cv.height = H * DPR;
    if (coverMode) { cv.style.cssText = "position:static;width:100%;height:auto"; }
    scale = Math.min(W / COL_W, H / VIEW_H);
    api.halfW = W / scale / 2; api.halfH = H / scale / 2;
  }

  // ---------- run state + api for modes ----------
  var state = "menu", daily = false, score = 0, combo = 0, runStars = 0, revived = false, shake = 0;
  var particles = [], bg = [];
  var api = {
    D: D, P: P, rng: Math.random, cam: { x: 0, y: 0 }, halfW: 200, halfH: 320, t: 0,
    get state() { return state; }, get score() { return score; }, get daily() { return daily; },
    hud: "",
    sfx: sfx,
    addScore: function (n, x, y) {
      score += n || 1; combo++; sfx("point", combo);
      if (x !== undefined) burst(x, y, P.accent || "#6cf", 10);
    },
    resetCombo: function () { combo = 0; },
    star: function (x, y) { runStars++; score++; sfx("star"); burst(x, y, P.star || "#ffd84d", 12); },
    die: function () {
      if (BOT) { if (state === "play") { state = "dead"; shake = 14; sfx("die"); } return; }
      if (state === "play" && !coverMode) gameOver();
    },
    burst: burst, shake: function (n) { shake = Math.max(shake, n); },
    skinColor: function () { return (skinList()[store.skin] || {}).color || P.player || "#fff"; },
    star5: star5,
  };
  resize();
  window.addEventListener("resize", resize);

  function burst(x, y, color, n) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, s = 60 + Math.random() * 220;
      particles.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, color: color });
    }
  }
  function star5(x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 10; i++) { var rr = i % 2 ? r * 0.45 : r, a = (rot || 0) + i * Math.PI / 5 - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
  }

  function newRun(isDaily) {
    daily = !!isDaily;
    api.rng = daily ? mulberry(hash(SLUG + today())) : Math.random;
    score = 0; combo = 0; runStars = 0; revived = false; shake = 0; particles = [];
    api.cam.x = 0; api.cam.y = 0; api.hud = "";
    M.reset(api);
  }
  function start(isDaily) {
    audioInit(); newRun(isDaily);
    hide("menu"); hide("over"); $("hud").classList.remove("hidden");
    state = "play"; Ads.gameplayStart(); hintT = store.best < 3 ? 3.5 : 0;
  }
  var hintT = 0;
  function gameOver() {
    state = "dead"; shake = 14; sfx("die");
    Ads.gameplayStop();
    store.stars += runStars; save("stars", store.stars);
    var newBest = score > store.best;
    if (newBest) { store.best = score; save("best", score); }
    var info = "★ " + runStars + " this run · total ★ " + store.stars;
    if (daily) {
      var t = today();
      if (store.lastDaily !== t) {
        store.streak = store.lastDaily === yesterday() ? store.streak + 1 : 1;
        store.lastDaily = t; save("streak", store.streak); save("lastDaily", t);
      }
      if (store.dailyBest.day !== t || score > store.dailyBest.score) { store.dailyBest = { day: t, score: score }; save("dailyBest", store.dailyBest); }
      info = "Today's daily best: " + store.dailyBest.score + " · 🔥 " + store.streak + "-day streak<br>" + info;
    }
    setTimeout(function () {
      $("overTitle").textContent = beat && score > beat ? "You beat " + (from || "your friend") + "! 🎉" : (newBest ? "New best!" : "Game over");
      $("overScore").textContent = "Score " + score + "  ·  Best " + store.best;
      $("overInfo").innerHTML = info + nextSkinText();
      $("revive").classList.toggle("hidden", revived || !Ads.hasRewarded || !M.revive);
      $("share").classList.toggle("hidden", !canShare || score < 1);
      $("nameIn").classList.toggle("hidden", !canShare || score < 1); $("nameIn").value = store.name;
      $("shareMsg").classList.add("hidden");
      show("over");
    }, 650);
  }
  function revive() {
    Ads.rewarded().then(function (ok) {
      if (!ok) return;
      revived = true; combo = 0; M.revive(api);
      hide("over"); state = "play"; Ads.gameplayStart();
    });
  }

  // ---------- loop ----------
  var last = 0;
  function update(dt) {
    api.t += dt;
    if (state === "play") M.update(dt, api); else if (M.idle) M.idle(dt, api);
    particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; p.life -= dt; });
    particles = particles.filter(function (p) { return p.life > 0; });
    shake *= 0.9;
    $("score").textContent = score;
    if (hintT > 0) hintT -= dt;
    $("sub").textContent = (hintT > 0 && state === "play") ? (C.tagline || M.tagline || "") : api.hud ||
      (beat && state === "play" ? (score > beat ? "Beat " + beat + " ✅" : "Target " + beat) : "") || (daily ? "Daily challenge" : (combo > 4 ? "Combo x" + combo : ""));
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, P.bgTop || "#0b1026"); g.addColorStop(1, P.bgBottom || "#2b1055");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "#ffffff";
    bg.forEach(function (s) {
      var x = ((s.x * W - api.cam.x * s.d * scale * 0.3) % W + W) % W;
      var y = ((s.y * H - api.cam.y * s.d * scale * 0.3) % H + H) % H;
      ctx.globalAlpha = (0.15 + s.d) * (P.bgDots === false ? 0 : 1); ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.283); ctx.fill();
    });
    ctx.globalAlpha = 1;
    var sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
    ctx.setTransform(DPR * scale, 0, 0, DPR * scale, DPR * (W / 2 + sx - api.cam.x * scale), DPR * (H / 2 + sy - api.cam.y * scale));
    M.draw(ctx, api);
    particles.forEach(function (p) { ctx.globalAlpha = Math.max(0, Math.min(1, p.life)); ctx.fillStyle = p.color; ctx.fillRect(p.x - 3, p.y - 3, 6, 6); });
    ctx.globalAlpha = 1;
  }
  function frame(now) {
    var dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (!adPaused) update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  for (var i = 0; i < 90; i++) bg.push({ x: Math.random(), y: Math.random(), r: Math.random() * 1.6 + 0.3, d: Math.random() * 0.5 + 0.1 });

  // ---------- menus and colour unlocks (retention) ----------
  function skinList() {
    return C.skins || [
      { color: P.player || "#ffffff", cost: 0 }, { color: "#ff7eb3", cost: 25 }, { color: "#7afcff", cost: 60 },
      { color: "#feff9c", cost: 120 }, { color: "#b4ff8a", cost: 200 }, { color: "#ff9f43", cost: 350 },
    ];
  }
  function nextSkinText() {
    var next = skinList().filter(function (s) { return s.cost > store.stars; })[0];
    return next ? "<br>Next colour unlocks at ★ " + next.cost : "";
  }
  function renderMenu() {
    if (beat) { $("challenge").textContent = "🏆 " + (from || "A friend") + " scored " + beat + ". Can you beat it?"; $("challenge").classList.remove("hidden"); }
    var lines = ["Best " + store.best + " · ★ " + store.stars];
    if (store.streak > 0) lines.push((store.lastDaily === today() ? "✅ Daily done" : "🎯 Daily ready") + " · 🔥 " + store.streak + "-day streak");
    $("stats").innerHTML = lines.join("<br>");
    var box = $("skins"); box.innerHTML = "";
    skinList().forEach(function (s, i) {
      var b = document.createElement("button");
      b.className = "skin" + (i === store.skin ? " sel" : "") + (s.cost > store.stars ? " locked" : "");
      b.style.background = s.color; b.setAttribute("data-cost", "★" + s.cost); b.setAttribute("aria-label", "Colour " + (i + 1));
      b.onclick = function (e) { e.stopPropagation(); if (s.cost <= store.stars) { store.skin = i; save("skin", i); renderMenu(); } };
      box.appendChild(b);
    });
  }
  function show(id) { $(id).classList.remove("hidden"); if (id === "menu") renderMenu(); }
  function hide(id) { $(id).classList.add("hidden"); }
  function bind(id, fn) { $(id).addEventListener("click", function (e) { e.stopPropagation(); fn(); }); }
  bind("play", function () { start(false); });
  bind("daily", function () { start(true); });
  bind("retry", function () { var d = daily; hide("over"); Ads.maybeInterstitial().then(function () { start(d); }); });
  bind("home", function () { hide("over"); state = "menu"; newRun(false); $("hud").classList.add("hidden"); show("menu"); });
  bind("revive", revive);
  bind("share", doShare);
  $("nameIn").addEventListener("input", function () { store.name = this.value.replace(/[^\p{L}\p{N} _.-]/gu, "").slice(0, 16); save("name", store.name); });
  $("nameIn").addEventListener("pointerdown", function (e) { e.stopPropagation(); });
  bind("mute", function () { audioInit(); setMuted(!store.muted); });

  function toWorld(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left - W / 2) / scale + api.cam.x, y: (e.clientY - r.top - H / 2) / scale + api.cam.y };
  }
  var held = false;
  function press(x, y) { audioInit(); if (state !== "play" || adPaused || held) return; held = true; M.down(x, y, api); }
  function release() { if (!held) return; held = false; if (state === "play" && M.up) M.up(api); }
  cv.addEventListener("pointerdown", function (e) { var w = toWorld(e); press(w.x, w.y); });
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);
  window.addEventListener("keydown", function (e) {
    if (e.repeat) return;
    if (e.code === "Space" || e.code === "ArrowUp") { e.preventDefault(); press(0, 0); }
    if (e.code === "ArrowLeft") { e.preventDefault(); press(-100, 0); }
    if (e.code === "ArrowRight") { e.preventDefault(); press(100, 0); }
  });
  window.addEventListener("keyup", function (e) { if (["Space", "ArrowUp", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) release(); });
  window.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  document.addEventListener("visibilitychange", function () { last = 0; applyVolume(); });

  // ---------- boot ----------
  document.title = C.title || document.title;
  $("title").textContent = C.title || "Game";
  $("tagline").textContent = C.tagline || M.tagline || "";
  var root = document.documentElement.style;
  root.setProperty("--accent", P.accent || "#66ccff"); root.setProperty("--accent2", P.accent2 || "#ffcc66");
  root.setProperty("--text", P.text || "#ffffff");
  setMuted(store.muted);
  newRun(false);
  window.__shell = { api: api, get state() { return state; }, get score() { return score; } }; // used by tools/test

  if (coverMode) {
    // index.html?cover=1920x1080 renders a still image for the portal listing.
    ["menu", "over", "loading", "mute"].forEach(hide);
    state = "menu"; api.cover = true;
    for (var k = 0; k < 90; k++) { try { update(1 / 60); } catch (e) {} }
    scale *= 1.25; api.halfW = W / scale / 2; api.halfH = H / scale / 2;
    draw();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = P.text || "#fff"; ctx.textAlign = "center";
    ctx.font = "800 " + Math.round(Math.min(H * 0.13, W * 0.1)) + "px system-ui, sans-serif";
    ctx.shadowColor = "#000a"; ctx.shadowBlur = 24;
    ctx.fillText(C.title || "Game", W / 2, H * 0.22); ctx.shadowBlur = 0;
    if (/nolink/.test(location.search)) return;
    var a = document.createElement("a"); a.textContent = "Download " + W + "x" + H + " PNG";
    a.download = SLUG + "-" + W + "x" + H + ".png"; a.href = cv.toDataURL("image/png"); a.id = "coverLink";
    a.style.cssText = "display:block;padding:16px;font-size:20px;color:#fff;background:#222";
    document.body.style.overflow = "auto"; document.body.insertBefore(a, cv);
    return;
  }

  if (BOT) {
    // Deterministic: daily-challenge seed, fixed time steps, no real-time loop.
    ["menu", "over", "loading", "mute"].forEach(hide);
    window.__bot = {
      begin: function () { newRun(true); api.t = 0; BOT.frame = 0; BOT.log = []; held = false; state = "play"; $("hud").classList.remove("hidden"); hintT = 0; },
      fast: function (dt) { BOT.frame++; api.t += dt; if (state === "play") M.update(dt, api); },
      step: function (dt) { BOT.frame++; update(dt); },
      render: draw,
      press: function (x) { press(x || 0, 0); },
      release: release,
      get state() { return state; }, get score() { return score; }, get log() { return BOT.log; },
    };
    return;
  }
  Ads.init().then(function () {
    hide("loading"); Ads.loadingDone(); show("menu");
    requestAnimationFrame(frame);
  });
})();
