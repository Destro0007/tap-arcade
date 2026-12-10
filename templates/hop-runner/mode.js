// HOP RUNNER: auto-run over rooftops. Tap to jump, tap again in the air for a double jump.
window.GameMode = (function () {
  var X0 = -110, GROUND = 140, y, vy, jumps, segs, dist, speed, spin;
  function groundAt(x) { for (var i = 0; i < segs.length; i++) { var s = segs[i]; if (x >= s.x && x <= s.x + s.w) return s.top; } return null; }
  function spawn(api) {
    var r = api.rng, last = segs[segs.length - 1], gap = api.D.gapMin + r() * (api.D.gapMax - api.D.gapMin) * Math.min(1, 0.5 + api.score * 0.02);
    var top = Math.max(GROUND - 110, Math.min(GROUND + 40, last.top + (r() - 0.5) * 120));
    var w = 160 + r() * 260;
    segs.push({ x: last.x + last.w + gap, w: w, top: top });
    if (r() < api.D.starChance) segs[segs.length - 1].star = { x: last.x + last.w + gap / 2, y: Math.min(last.top, top) - 90, got: false };
  }
  return {
    tagline: "Tap to jump. Tap again to double jump.",
    defaults: { speed: 300, speedGain: 4, maxSpeed: 560, jump: 820, gravity: 2600, gapMin: 70, gapMax: 170, starChance: 0.5 },
    reset: function (api) { segs = [{ x: -api.halfW - 50, w: api.halfW + 400, top: GROUND }]; y = GROUND; vy = 0; jumps = 0; dist = 0; spin = 0; for (var i = 0; i < 6; i++) spawn(api); },
    idle: function (dt) { dist += 60 * dt; },
    update: function (dt, api) {
      var D = api.D; speed = Math.min(D.maxSpeed, D.speed + api.score * D.speedGain); dist += speed * dt;
      segs.forEach(function (s) { s.x -= speed * dt; if (s.star) s.star.x -= speed * dt; });
      var prevY = y; vy += D.gravity * dt; y += vy * dt;
      if (jumps > 0) spin += dt * 10;
      var g = groundAt(X0);
      if (g !== null && prevY <= g + 2 && y >= g) { y = g; vy = 0; jumps = 0; spin = 0; }
      else if (g !== null && y > g + 6 && prevY > g + 2) { /* ran into a wall */ api.burst(X0, y, api.skinColor(), 30); api.die(); return; }
      if (y > api.halfH + 40) { api.die(); return; }
      segs.forEach(function (s) {
        if (!s.passed && s.x + s.w < X0) { s.passed = true; api.addScore(1); }
        if (s.star && !s.star.got && Math.hypot(s.star.x - X0, s.star.y - (y - 16)) < 30) { s.star.got = true; api.star(s.star.x, s.star.y); }
      });
      segs = segs.filter(function (s) { return s.x + s.w > -api.halfW - 100; });
      while (segs[segs.length - 1].x < api.halfW + 400) spawn(api);
    },
    down: function (x, yy, api) { if (jumps < 2) { vy = -api.D.jump * (jumps ? 0.85 : 1); jumps++; api.sfx("tap"); } },
    revive: function (api) {
      var s = segs.filter(function (s) { return s.x + s.w > X0 + 40; })[0];
      if (s) { var shift = X0 - s.x - 20; segs.forEach(function (q) { q.x += shift; if (q.star) q.star.x += shift; }); y = s.top; } vy = 0; jumps = 0;
    },
    draw: function (ctx, api) {
      var cols = api.P.planets || ["#555"];
      ctx.fillStyle = "#ffffff10";
      for (var i = 0; i < 8; i++) { var bx = ((i * 140 - dist * 0.3) % 1120 + 1120) % 1120 - 560, h = 120 + (i * 53) % 140; ctx.fillRect(bx, GROUND - h - 40, 90, api.halfH + h); }
      segs.forEach(function (s, i) {
        ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(s.x, s.top, s.w, api.halfH - s.top + 10);
        ctx.fillStyle = "#ffffff55"; ctx.fillRect(s.x, s.top, s.w, 6);
        ctx.fillStyle = "#0002"; for (var wx = s.x + 20; wx < s.x + s.w - 30; wx += 46) for (var wy = s.top + 30; wy < api.halfH; wy += 50) ctx.fillRect(wx, wy, 20, 24);
        if (s.star && !s.star.got) { ctx.fillStyle = api.P.star; api.star5(s.star.x, s.star.y, 13, api.t * 2); }
      });
      var c = api.skinColor(); ctx.save(); ctx.translate(X0, y - 16); ctx.rotate(spin); ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 12;
      ctx.fillRect(-15, -15, 30, 30); ctx.shadowBlur = 0; ctx.fillStyle = "#000a"; ctx.fillRect(4, -7, 5, 6); ctx.restore();
    },
  };
})();
