// GRAVITY FLIP: run along the floor or the ceiling. Tap to flip gravity and fall to the other side.
window.GameMode = (function () {
  var HALL = 150, P0 = -110, y, vy, g, blocks, nextX, dist, speed, onSurface;
  function spawn(api) {
    var r = api.rng, top = r() < 0.5, h = 50 + r() * 70, w = 30 + r() * 40;
    blocks.push({ x: nextX, w: w, h: h, top: top });
    if (r() < api.D.starChance) blocks.push({ x: nextX + w / 2, star: true, y: (r() - 0.5) * 120 });
    nextX += api.D.gapMin + r() * (api.D.gapMax - api.D.gapMin);
  }
  return {
    tagline: "Tap to flip gravity. Floor or ceiling, choose fast.",
    defaults: { speed: 280, speedGain: 5, maxSpeed: 600, gravity: 2600, gapMin: 200, gapMax: 330, starChance: 0.4 },
    reset: function (api) { y = HALL - 14; vy = 0; g = 1; blocks = []; nextX = 300; dist = 0; onSurface = true; for (var i = 0; i < 8; i++) spawn(api); },
    idle: function (dt) { dist += 80 * dt; },
    update: function (dt, api) {
      speed = Math.min(api.D.maxSpeed, api.D.speed + api.score * api.D.speedGain);
      dist += speed * dt;
      vy += api.D.gravity * g * dt; y += vy * dt;
      if (y > HALL - 14) { y = HALL - 14; vy = 0; onSurface = true; }
      if (y < -HALL + 14) { y = -HALL + 14; vy = 0; onSurface = true; }
      blocks.forEach(function (b) {
        b.x -= speed * dt;
        if (b.done) return;
        if (b.star) { if (Math.hypot(b.x - P0, b.y - y) < 26) { b.done = true; api.star(b.x, b.y); } return; }
        var by = b.top ? -HALL : HALL - b.h;
        if (P0 + 12 > b.x && P0 - 12 < b.x + b.w && y + 12 > by && y - 12 < by + b.h) { api.burst(P0, y, api.skinColor(), 30); api.die(); }
        else if (b.x + b.w < P0 - 12) { b.done = true; api.addScore(1); }
      });
      nextX -= speed * dt;
      blocks = blocks.filter(function (b) { return b.x > -api.halfW - 100 && !(b.star && b.done); });
      while (nextX < api.halfW + 600) spawn(api);
    },
    down: function (x, yy, api) { if (!onSurface) return; g = -g; onSurface = false; vy = g * 120; api.sfx("tap"); },
    revive: function (api) { blocks = blocks.filter(function (b) { return b.x > P0 + 260 || b.done; }); },
    draw: function (ctx, api) {
      var c = api.P.accent || "#6cf", hw = api.halfW;
      ctx.fillStyle = "#00000033"; ctx.fillRect(-hw, -api.halfH, hw * 2, api.halfH - HALL); ctx.fillRect(-hw, HALL, hw * 2, api.halfH - HALL);
      ctx.strokeStyle = c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-hw, -HALL); ctx.lineTo(hw, -HALL); ctx.moveTo(-hw, HALL); ctx.lineTo(hw, HALL); ctx.stroke();
      ctx.strokeStyle = "#ffffff22"; ctx.lineWidth = 2;
      for (var x = -((dist * 0.5) % 60) - hw; x < hw; x += 60) { ctx.beginPath(); ctx.moveTo(x, -HALL); ctx.lineTo(x - 20, -HALL - 30); ctx.moveTo(x, HALL); ctx.lineTo(x - 20, HALL + 30); ctx.stroke(); }
      var cols = api.P.planets || ["#f66"];
      blocks.forEach(function (b, i) {
        if (b.star) { if (!b.done) { ctx.fillStyle = api.P.star; api.star5(b.x, b.y, 12, api.t * 2); } return; }
        var by = b.top ? -HALL : HALL - b.h;
        ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(b.x, by, b.w, b.h);
        ctx.fillStyle = "#0003"; ctx.fillRect(b.x, by, 6, b.h);
      });
      var s = api.skinColor(); ctx.fillStyle = s; ctx.shadowColor = s; ctx.shadowBlur = 16;
      ctx.save(); ctx.translate(P0, y); ctx.rotate(dist / 40); ctx.fillRect(-12, -12, 24, 24); ctx.restore(); ctx.shadowBlur = 0;
    },
  };
})();
