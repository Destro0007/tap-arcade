// ORBIT LEAP: circle a planet, tap to fly off on the tangent, get caught by the next orbit ring.
window.GameMode = (function () {
  var COL = 400, planets, stars, pl, trail, last, flyT;
  function makePlanet(api, prev, i) {
    var D = api.D, r = api.rng;
    var orbit = Math.max(D.orbitMin, D.orbitMax - i * D.shrinkPerPoint) * (0.9 + r() * 0.2);
    var gap = D.gapMin + r() * (D.gapMax - D.gapMin), x, y, tries = 0;
    do { x = (r() - 0.5) * (COL - orbit * 2 - 20); y = prev ? prev.y - gap : 0; tries++; }
    while (prev && Math.hypot(x - prev.x, y - prev.y) < prev.orbit + orbit + 50 && tries < 20);
    var colors = api.P.planets || ["#ff6b6b", "#feca57", "#48dbfb", "#1dd1a1"];
    return { x: x, baseX: x, y: y, orbit: orbit, body: orbit * (0.38 + r() * 0.12), color: colors[i % colors.length],
      moving: i >= D.moveFrom && r() < 0.5, phase: r() * 6.28, amp: Math.max(0, Math.min(D.moveAmp, COL / 2 - orbit - 10 - Math.abs(x))) };
  }
  function addPlanet(api) {
    var prev = planets[planets.length - 1], p = makePlanet(api, prev, planets.length);
    planets.push(p);
    if (prev && api.rng() < api.D.starChance) {
      var t = 0.4 + api.rng() * 0.2;
      stars.push({ x: prev.x + (p.x - prev.x) * t, y: prev.y + (p.y - prev.y) * t, got: false });
    }
  }
  function orbitMove(api, dt, k) {
    var p = planets[pl.p], D = api.D;
    pl.a += Math.min(D.maxSpeed, D.orbitSpeed * (1 + api.score * D.speedGain)) * pl.dir * dt * k;
    pl.x = p.x + Math.cos(pl.a) * p.orbit; pl.y = p.y + Math.sin(pl.a) * p.orbit;
  }
  function common(api, dt) {
    planets.forEach(function (p) { if (p.moving) p.x = p.baseX + Math.sin(api.t * api.D.moveSpeed + p.phase) * p.amp; });
    trail.push({ x: pl.x, y: pl.y }); if (trail.length > 18) trail.shift();
    var target = planets[last].y - api.halfH * 0.3;
    api.cam.y += (target - api.cam.y) * Math.min(1, dt * 4);
  }
  return {
    tagline: "Tap to leap from orbit to orbit",
    defaults: { orbitSpeed: 2.2, speedGain: 0.03, maxSpeed: 4.2, flySpeed: 640, gapMin: 200, gapMax: 270,
      orbitMax: 72, orbitMin: 46, shrinkPerPoint: 0.9, moveFrom: 8, moveAmp: 70, moveSpeed: 1.1, starChance: 0.7 },
    reset: function (api) {
      planets = []; stars = []; trail = [];
      for (var i = 0; i < 8; i++) addPlanet(api);
      pl = { mode: "orbit", p: 0, a: Math.PI / 2, dir: 1, x: 0, y: 0, vx: 0, vy: 0 }; last = 0;
      api.cam.y = -api.halfH * 0.3;
    },
    idle: function (dt, api) { if (pl.mode === "orbit") orbitMove(api, dt, 0.6); common(api, dt); },
    update: function (dt, api) {
      if (pl.mode === "orbit") orbitMove(api, dt, 1);
      else {
        flyT += dt;
        for (var s = 0; s < 4 && pl.mode === "fly"; s++) {
          pl.x += pl.vx * dt / 4; pl.y += pl.vy * dt / 4;
          for (var j = pl.p + 1; j < planets.length; j++) {
            var q = planets[j];
            if (Math.hypot(pl.x - q.x, pl.y - q.y) <= q.orbit) {
              var dx = pl.x - q.x, dy = pl.y - q.y;
              pl.a = Math.atan2(dy, dx); pl.dir = (dx * pl.vy - dy * pl.vx) >= 0 ? 1 : -1;
              api.addScore(j - pl.p, pl.x, pl.y); pl.p = j; pl.mode = "orbit"; last = j;
              while (planets.length < j + 8) addPlanet(api);
              break;
            }
          }
        }
        if (pl.mode === "fly" && (Math.abs(pl.x) > COL / 2 + 60 || pl.y > api.cam.y + api.halfH || flyT > 2.2)) {
          api.burst(pl.x, pl.y, api.skinColor(), 30); pl.mode = "dead"; api.die();
        }
      }
      stars.forEach(function (st) { if (!st.got && Math.hypot(pl.x - st.x, pl.y - st.y) < 22) { st.got = true; api.star(st.x, st.y); } });
      common(api, dt);
    },
    down: function (x, y, api) {
      if (pl.mode !== "orbit") return;
      pl.vx = -Math.sin(pl.a) * pl.dir * api.D.flySpeed; pl.vy = Math.cos(pl.a) * pl.dir * api.D.flySpeed;
      pl.mode = "fly"; flyT = 0; api.sfx("tap");
    },
    _dbg: function () { return { planets: planets, pl: pl }; },
    revive: function (api) { pl.mode = "orbit"; pl.p = last; pl.a = Math.PI / 2; trail = []; },
    draw: function (ctx, api) {
      planets.forEach(function (p, i) {
        if (Math.abs(p.y - api.cam.y) > api.halfH + 150) return;
        ctx.strokeStyle = api.P.orbit || "#ffffff55"; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.orbit, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
        var g = ctx.createRadialGradient(p.x - p.body * 0.3, p.y - p.body * 0.3, p.body * 0.1, p.x, p.y, p.body);
        g.addColorStop(0, "#fff"); g.addColorStop(0.25, p.color); g.addColorStop(1, "#00000088");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.body, 0, 6.283); ctx.fill();
        if (i === pl.p + 1 && api.state === "play") {
          ctx.strokeStyle = api.P.accent || "#6cf"; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(api.t * 7);
          ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(p.x, p.y, p.orbit, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1;
        }
      });
      ctx.fillStyle = api.P.star || "#ffd84d";
      stars.forEach(function (s) { if (!s.got) api.star5(s.x, s.y, 11, api.t * 2); });
      var c = api.skinColor();
      trail.forEach(function (t, i) { ctx.globalAlpha = i / trail.length * 0.5; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(t.x, t.y, 4 + i * 0.3, 0, 6.283); ctx.fill(); });
      ctx.globalAlpha = 1;
      if (pl.mode !== "dead") { ctx.shadowColor = c; ctx.shadowBlur = 20; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(pl.x, pl.y, 10, 0, 6.283); ctx.fill(); ctx.shadowBlur = 0; }
    },
  };
})();
