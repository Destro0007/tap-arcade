// SHIELD SPIN: guard the core. The shield always spins; tap to reverse it. Block the red shots, let the stars through.
window.GameMode = (function () {
  var CORE = 32, SR = 84, ARC = 2.0, a, dir, foes, timer;
  function diff(x, y) { var d = (x - y) % 6.2832; if (d < -Math.PI) d += 6.2832; if (d > Math.PI) d -= 6.2832; return d; }
  function spawn(api) {
    var ang = api.rng() * 6.283, star = api.rng() < api.D.starChance;
    var dist = Math.max(api.halfW, api.halfH) + 30;
    foes.push({ ang: ang, d: dist, star: star, v: Math.min(api.D.maxFoeSpeed, api.D.foeSpeed + api.score * api.D.foeGain) * (star ? 0.8 : 1) });
  }
  return {
    tagline: "Tap to reverse the shield. Block shots, let stars in.",
    defaults: { spin: 2.6, spinGain: 0.03, maxSpin: 4.5, foeSpeed: 130, foeGain: 3, maxFoeSpeed: 320, every: 1.2, minEvery: 0.42, everyGain: 0.015, starChance: 0.18 },
    reset: function (api) { a = 0; dir = 1; foes = []; timer = 0.8; },
    idle: function (dt) { a += dt; },
    update: function (dt, api) {
      a += dir * Math.min(api.D.maxSpin, api.D.spin + api.score * api.D.spinGain) * dt;
      timer -= dt; if (timer <= 0) { spawn(api); timer = Math.max(api.D.minEvery, api.D.every - api.score * api.D.everyGain); }
      foes.forEach(function (f) {
        var before = f.d; f.d -= f.v * dt;
        var x = Math.cos(f.ang) * f.d, y = Math.sin(f.ang) * f.d;
        if (before > SR && f.d <= SR && Math.abs(diff(f.ang, a)) < ARC / 2) {
          f.dead = true;
          if (f.star) api.burst(x, y, "#888", 8); else { api.addScore(1, x, y); api.shake(3); }
        } else if (f.d <= CORE) {
          f.dead = true;
          if (f.star) api.star(x, y); else { api.burst(0, 0, api.skinColor(), 40); api.die(); }
        }
      });
      foes = foes.filter(function (f) { return !f.dead; });
    },
    down: function (x, y, api) { dir = -dir; api.sfx("tap"); },
    revive: function () { foes = []; timer = 1; },
    draw: function (ctx, api) {
      var c = api.skinColor();
      ctx.strokeStyle = api.P.orbit || "#fff3"; ctx.lineWidth = 2; ctx.setLineDash([4, 8]);
      ctx.beginPath(); ctx.arc(0, 0, SR, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      var g = ctx.createRadialGradient(0, 0, 4, 0, 0, CORE + 10); g.addColorStop(0, "#fff"); g.addColorStop(0.5, c); g.addColorStop(1, c + "00");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, CORE + 10, 0, 6.283); ctx.fill();
      ctx.strokeStyle = api.P.accent || "#6cf"; ctx.lineWidth = 12; ctx.lineCap = "round"; ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16;
      ctx.beginPath(); ctx.arc(0, 0, SR, a - ARC / 2, a + ARC / 2); ctx.stroke(); ctx.shadowBlur = 0; ctx.lineCap = "butt";
      foes.forEach(function (f) {
        var x = Math.cos(f.ang) * f.d, y = Math.sin(f.ang) * f.d;
        if (f.star) { ctx.fillStyle = api.P.star; api.star5(x, y, 13, api.t * 3); }
        else { ctx.fillStyle = (api.P.planets || ["#ff4d4d"])[0]; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
          ctx.strokeStyle = "#fff8"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(f.ang) * 22, y + Math.sin(f.ang) * 22); ctx.stroke(); }
      });
    },
  };
})();
