// COLOR SORT: shapes drop down the chute. Tap left or right to throw each one into the bin of its colour.
window.GameMode = (function () {
  var items, timer, binY, colors, nextSwap, hudT;
  function spawn(api) {
    var r = api.rng, star = r() < api.D.starChance;
    items.push({ x: 0, y: -api.halfH - 30, c: r() < 0.5 ? 0 : 1, star: star, vx: 0, thrown: false, shape: Math.floor(r() * 3) });
  }
  function fall(api) { return Math.min(api.D.maxFall, api.D.fall + api.score * api.D.fallGain); }
  return {
    tagline: "Tap left or right. Sort every colour.",
    defaults: { fall: 130, fallGain: 4, maxFall: 420, every: 1.3, minEvery: 0.45, everyGain: 0.02, starChance: 0.12, swapFrom: 15 },
    reset: function (api) {
      var p = api.P.planets || ["#ff6b6b", "#48dbfb"]; colors = [p[0], p[2 % p.length]];
      items = []; timer = 0.3; binY = api.halfH - 70; nextSwap = api.D.swapFrom; hudT = 0;
    },
    idle: function () {},
    update: function (dt, api) {
      binY = api.halfH - 70;
      timer -= dt; if (timer <= 0) { spawn(api); timer = Math.max(api.D.minEvery, api.D.every - api.score * api.D.everyGain); }
      var v = fall(api);
      items.forEach(function (it) {
        if (it.thrown) {
          it.x += it.vx * dt; it.y += 600 * dt;
          if (!it.done && Math.abs(it.x) > 110 && it.y > binY - 30) {
            it.done = true; var side = it.x < 0 ? 0 : 1;
            if (it.star) api.star(it.x, it.y);
            else if (side === it.c) api.addScore(1, it.x, binY);
            else { api.burst(it.x, binY, colors[it.c], 30); api.die(); }
          }
        } else {
          it.y += v * dt;
          if (it.y > binY - 30) { api.burst(0, it.y, colors[it.c], 30); api.die(); }
        }
      });
      items = items.filter(function (it) { return it.y < api.halfH + 50; });
      if (api.score >= nextSwap) {
        colors.reverse(); items.forEach(function (it) { if (!it.thrown) it.c = 1 - it.c; });
        nextSwap = api.score + 10 + Math.floor(api.rng() * 6); hudT = 1.2;
      }
      hudT -= dt; api.hud = hudT > 0 ? "Bins swapped!" : "";
    },
    down: function (x, y, api) {
      var low = null;
      items.forEach(function (it) { if (!it.thrown && (!low || it.y > low.y)) low = it; });
      if (!low) return;
      low.thrown = true; low.vx = x < 0 ? -900 : 900; api.sfx("tap");
    },
    revive: function (api) { items = []; timer = 1; },
    draw: function (ctx, api) {
      ctx.fillStyle = "#ffffff12"; ctx.fillRect(-40, -api.halfH, 80, binY + api.halfH);
      [0, 1].forEach(function (s) {
        var x = s ? 110 : -190; ctx.fillStyle = colors[s];
        ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, binY - 30, 80, 90, 12) : ctx.rect(x, binY - 30, 80, 90); ctx.fill(); ctx.globalAlpha = 1;
        ctx.fillStyle = "#0004"; ctx.fillRect(x + 6, binY - 24, 68, 10);
      });
      items.forEach(function (it) {
        if (it.done) return;
        if (it.star) { ctx.fillStyle = api.P.star; api.star5(it.x, it.y, 20, api.t * 3); return; }
        ctx.fillStyle = colors[it.c]; ctx.strokeStyle = "#fff"; ctx.lineWidth = 3; ctx.beginPath();
        if (it.shape === 0) ctx.arc(it.x, it.y, 22, 0, 6.283);
        else if (it.shape === 1) ctx.rect(it.x - 20, it.y - 20, 40, 40);
        else { ctx.moveTo(it.x, it.y - 24); ctx.lineTo(it.x + 22, it.y + 18); ctx.lineTo(it.x - 22, it.y + 18); ctx.closePath(); }
        ctx.fill(); ctx.stroke();
      });
      ctx.strokeStyle = "#ff4d4d88"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-40, binY - 30); ctx.lineTo(40, binY - 30); ctx.stroke();
    },
  };
})();
