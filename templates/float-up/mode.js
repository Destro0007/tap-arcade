// FLOAT UP: hold to rise, let go to sink. Drift through gaps in the coral walls.
window.GameMode = (function () {
  var X0 = -100, y, vy, walls, nextX, holding, dist, speed;
  function spawn(api) {
    var r = api.rng, gap = Math.max(api.D.gapMinSize, api.D.gapSize - api.score * 2.2);
    var cy = (r() - 0.5) * Math.min(360, api.halfH * 2 - gap - 80);
    walls.push({ x: nextX, w: 60, cy: cy, gap: gap });
    if (r() < api.D.starChance) walls.push({ x: nextX + 30, star: true, y: cy });
    nextX += api.D.spacing * (0.85 + r() * 0.3);
  }
  return {
    tagline: "Hold to float up, let go to sink.",
    defaults: { speed: 220, speedGain: 3, maxSpeed: 420, lift: 1700, gravity: 1300, maxV: 520, gapSize: 230, gapMinSize: 150, spacing: 280, starChance: 0.6 },
    reset: function (api) { y = 0; vy = 0; walls = []; nextX = 260; holding = false; dist = 0; for (var i = 0; i < 6; i++) spawn(api); },
    idle: function (dt, api) { y = Math.sin(api.t * 2) * 20; dist += 60 * dt; },
    update: function (dt, api) {
      var D = api.D; speed = Math.min(D.maxSpeed, D.speed + api.score * D.speedGain); dist += speed * dt;
      vy += (holding ? -D.lift : D.gravity) * dt; vy = Math.max(-D.maxV, Math.min(D.maxV, vy)); y += vy * dt;
      if (Math.abs(y) > api.halfH - 14) { api.burst(X0, y, api.skinColor(), 30); api.die(); return; }
      walls.forEach(function (w) {
        w.x -= speed * dt;
        if (w.done) return;
        if (w.star) { if (Math.hypot(w.x - X0, w.y - y) < 28) { w.done = true; api.star(w.x, w.y); } return; }
        if (X0 + 14 > w.x && X0 - 14 < w.x + w.w && (y - 14 < w.cy - w.gap / 2 || y + 14 > w.cy + w.gap / 2)) { api.burst(X0, y, api.skinColor(), 30); api.die(); }
        else if (w.x + w.w < X0 - 14) { w.done = true; api.addScore(1); }
      });
      nextX -= speed * dt;
      walls = walls.filter(function (w) { return w.x > -api.halfW - 100 && !(w.star && w.done); });
      while (nextX < api.halfW + 400) spawn(api);
    },
    down: function (x, yy, api) { holding = true; api.sfx("tap"); },
    up: function () { holding = false; },
    revive: function (api) { y = 0; vy = 0; holding = false; walls = walls.filter(function (w) { return w.x > X0 + 300 || w.done; }); },
    draw: function (ctx, api) {
      var cols = api.P.planets || ["#06d6a0"];
      walls.forEach(function (w, i) {
        if (w.star) { if (!w.done) { ctx.fillStyle = api.P.star; api.star5(w.x, w.y, 12, api.t * 2); } return; }
        ctx.fillStyle = cols[i % cols.length];
        var top = w.cy - w.gap / 2, bot = w.cy + w.gap / 2;
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(w.x, -api.halfH - 20, w.w, top + api.halfH + 20, 18) : ctx.rect(w.x, -api.halfH, w.w, top + api.halfH); ctx.fill();
        ctx.beginPath(); ctx.roundRect ? ctx.roundRect(w.x, bot, w.w, api.halfH - bot + 20, 18) : ctx.rect(w.x, bot, w.w, api.halfH - bot); ctx.fill();
      });
      var c = api.skinColor();
      ctx.strokeStyle = c; ctx.lineWidth = 3; ctx.fillStyle = c + "55";
      ctx.beginPath(); ctx.arc(X0, y, 15, 0, 6.283); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#ffffffaa"; ctx.beginPath(); ctx.arc(X0 - 5, y - 5, 4, 0, 6.283); ctx.fill();
      for (var i = 0; i < 4; i++) { var bx = X0 - 20 - ((dist * 0.7 + i * 25) % 100), by = y + Math.sin(dist / 30 + i) * 8; ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(bx, by, 3, 0, 6.283); ctx.stroke(); }
      ctx.globalAlpha = 1;
    },
  };
})();
