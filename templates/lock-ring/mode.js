// LOCK RING: a needle sweeps around a ring. Tap while it is inside the glowing target. Every hit flips the needle.
window.GameMode = (function () {
  var R = 130, a, dir, target, width, entered, gold;
  function norm(x) { x %= 6.2832; return x < 0 ? x + 6.2832 : x; }
  function diff(x, y) { var d = norm(x - y); return d > Math.PI ? d - 6.2832 : d; }
  function newTarget(api) {
    width = Math.max(api.D.minWidth, api.D.startWidth - api.score * api.D.shrink);
    target = norm(a + dir * (1.4 + api.rng() * 3.2));
    entered = false; gold = api.rng() < api.D.starChance;
  }
  function speed(api) { return Math.min(api.D.maxSpeed, api.D.speed + api.score * api.D.speedGain); }
  return {
    tagline: "Tap when the needle hits the target.",
    defaults: { speed: 2.4, speedGain: 0.07, maxSpeed: 6, startWidth: 0.75, minWidth: 0.26, shrink: 0.018, starChance: 0.2 },
    reset: function (api) { a = -Math.PI / 2; dir = 1; newTarget(api); },
    idle: function (dt, api) { a += dt * 1.2; },
    update: function (dt, api) {
      a += dir * speed(api) * dt;
      var d = diff(a, target), inside = Math.abs(d) < width / 2;
      if (inside) entered = true;
      else if (entered && Math.sign(d) === dir) { api.burst(Math.cos(a) * R, Math.sin(a) * R, api.skinColor(), 30); api.die(); }
    },
    down: function (x, y, api) {
      if (Math.abs(diff(a, target)) < width / 2 + 0.04) {
        var px = Math.cos(target) * R, py = Math.sin(target) * R;
        if (gold) api.star(px, py); else api.addScore(1, px, py);
        dir = -dir; api.shake(4); newTarget(api);
      } else { api.burst(Math.cos(a) * R, Math.sin(a) * R, api.skinColor(), 30); api.die(); }
    },
    revive: function (api) { newTarget(api); },
    draw: function (ctx, api) {
      ctx.lineCap = "round";
      ctx.strokeStyle = "#00000044"; ctx.lineWidth = 34; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = api.P.orbit || "#fff4"; ctx.lineWidth = 26; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.stroke();
      ctx.strokeStyle = gold ? api.P.star : (api.P.accent || "#6cf"); ctx.globalAlpha = 0.75 + 0.25 * Math.sin(api.t * 8);
      ctx.beginPath(); ctx.arc(0, 0, R, target - width / 2, target + width / 2); ctx.stroke(); ctx.globalAlpha = 1;
      if (gold) { ctx.fillStyle = "#000a"; api.star5(Math.cos(target) * R, Math.sin(target) * R, 9, 0); }
      var c = api.skinColor(); ctx.strokeStyle = c; ctx.lineWidth = 8; ctx.shadowColor = c; ctx.shadowBlur = 14;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 26), Math.sin(a) * (R - 26)); ctx.lineTo(Math.cos(a) * (R + 26), Math.sin(a) * (R + 26)); ctx.stroke();
      ctx.shadowBlur = 0; ctx.lineCap = "butt";
      if (api.state !== "play") return;
      ctx.fillStyle = api.P.text || "#fff"; ctx.globalAlpha = 0.9; ctx.font = "800 64px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(String(api.score), 0, 4); ctx.globalAlpha = 1; ctx.textBaseline = "alphabetic";
    },
  };
})();
