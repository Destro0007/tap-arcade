// LANE FLIP: two lanes, blocks rain down. Tap to swap lanes. Grab stars, dodge blocks.
window.GameMode = (function () {
  var LANE = 70, px, lane, obs, spawnY, speed, passed;
  function spawn(api) {
    var r = api.rng, l = r() < 0.5 ? 0 : 1, kind = r();
    obs.push({ lane: l, y: spawnY, h: 30 + r() * 40, star: false });
    if (kind < api.D.starChance) obs.push({ lane: 1 - l, y: spawnY, h: 0, star: true });
    spawnY -= api.D.gapMin + r() * (api.D.gapMax - api.D.gapMin) * Math.max(0.45, 1 - api.score * 0.01);
  }
  function lx(l) { return l ? LANE : -LANE; }
  return {
    tagline: "Tap to switch lanes. Don't get squashed.",
    defaults: { speed: 300, speedGain: 6, maxSpeed: 720, gapMin: 170, gapMax: 300, starChance: 0.35 },
    reset: function (api) { lane = 0; px = -LANE; obs = []; spawnY = -api.halfH - 60; speed = api.D.speed; passed = 0; for (var i = 0; i < 6; i++) spawn(api); },
    idle: function (dt, api) { px += (lx(lane) - px) * Math.min(1, dt * 18); },
    update: function (dt, api) {
      speed = Math.min(api.D.maxSpeed, api.D.speed + api.score * api.D.speedGain);
      px += (lx(lane) - px) * Math.min(1, dt * 18);
      var py = api.halfH * 0.62;
      spawnY += speed * dt;
      obs.forEach(function (o) {
        o.y += speed * dt;
        if (o.done) return;
        var ox = lx(o.lane);
        if (o.star) { if (Math.abs(ox - px) < 30 && Math.abs(o.y - py) < 28) { o.done = true; api.star(ox, o.y); } return; }
        if (Math.abs(ox - px) < 44 && o.y + o.h / 2 > py - 16 && o.y - o.h / 2 < py + 16) { api.burst(px, py, api.skinColor(), 30); api.die(); }
        else if (o.y - o.h / 2 > py + 16) { o.done = true; api.addScore(1); }
      });
      obs = obs.filter(function (o) { return o.y < api.halfH + 100 && !(o.star && o.done); });
      while (spawnY > -api.halfH - 400) spawn(api);
    },
    down: function (x, y, api) { lane = 1 - lane; api.sfx("tap"); },
    revive: function (api) { obs = obs.filter(function (o) { return o.y < api.halfH * 0.62 - 200 || o.done; }); },
    draw: function (ctx, api) {
      ctx.fillStyle = "#ffffff10"; ctx.fillRect(-LANE * 2, -api.halfH, LANE * 4, api.halfH * 2);
      ctx.strokeStyle = api.P.orbit || "#fff4"; ctx.setLineDash([20, 20]); ctx.lineWidth = 3;
      ctx.lineDashOffset = -api.t * speed; ctx.beginPath(); ctx.moveTo(0, -api.halfH); ctx.lineTo(0, api.halfH); ctx.stroke(); ctx.setLineDash([]);
      var cols = api.P.planets || ["#f66"];
      obs.forEach(function (o, i) {
        if (o.star) { ctx.fillStyle = api.P.star; api.star5(lx(o.lane), o.y, 14, api.t * 2); return; }
        ctx.fillStyle = cols[i % cols.length]; ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(lx(o.lane) - 50, o.y - o.h / 2, 100, o.h, 8) : ctx.rect(lx(o.lane) - 50, o.y - o.h / 2, 100, o.h); ctx.fill();
      });
      var c = api.skinColor(), py = api.halfH * 0.62;
      ctx.shadowColor = c; ctx.shadowBlur = 18; ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(px, py - 20); ctx.lineTo(px + 16, py + 16); ctx.lineTo(px - 16, py + 16); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
    },
  };
})();
