// FIT BUBBLE: hold to inflate, release inside the target band. Too small or too big and it's over.
window.GameMode = (function () {
  var r, growing, lo, hi, phase, timer, grade, MAXR = 180;
  function round(api) {
    var band = Math.max(api.D.minBand, api.D.band - api.score * api.D.bandShrink);
    var mid = 60 + api.rng() * (MAXR - 70 - band / 2);
    lo = mid - band / 2; hi = mid + band / 2; r = 12; growing = false; phase = "ready"; grade = "";
  }
  return {
    tagline: "Hold to grow. Let go in the zone.",
    defaults: { grow: 120, growGain: 4, maxGrow: 260, band: 42, minBand: 12, bandShrink: 1.1, perfect: 0.2, starChance: 1 },
    reset: function (api) { round(api); },
    idle: function (dt, api) { r = 40 + Math.sin(api.t * 2) * 20; },
    update: function (dt, api) {
      if (phase === "grow") {
        r += Math.min(api.D.maxGrow, api.D.grow + api.score * api.D.growGain) * dt;
        if (r > MAXR) { api.burst(0, 0, api.skinColor(), 40); api.die(); }
      } else if (phase === "result") { timer -= dt; if (timer <= 0) round(api); }
      api.hud = grade;
    },
    down: function (x, y, api) { if (phase === "ready") { phase = "grow"; api.sfx("tap"); } },
    up: function (api) {
      if (phase !== "grow") return;
      if (r >= lo && r <= hi) {
        var perfect = Math.abs(r - (lo + hi) / 2) < (hi - lo) * api.D.perfect;
        if (perfect) { api.star(0, -r); grade = "PERFECT!"; } else { grade = "Nice"; }
        api.addScore(1, 0, r); phase = "result"; timer = 0.45;
      } else { api.burst(0, 0, api.skinColor(), 40); api.die(); }
    },
    revive: function (api) { round(api); },
    draw: function (ctx, api) {
      ctx.fillStyle = (api.P.accent || "#6cf") + "33";
      ctx.beginPath(); ctx.arc(0, 0, hi, 0, 6.283); ctx.arc(0, 0, lo, 0, 6.283, true); ctx.fill();
      ctx.strokeStyle = api.P.accent || "#6cf"; ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(0, 0, lo, 0, 6.283); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, hi, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = "#ff4d4d66"; ctx.beginPath(); ctx.arc(0, 0, MAXR, 0, 6.283); ctx.stroke();
      var c = api.skinColor(), wob = phase === "grow" ? Math.sin(api.t * 30) * 1.5 : 0;
      var g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r + wob);
      g.addColorStop(0, "#ffffffcc"); g.addColorStop(0.4, c + "aa"); g.addColorStop(1, c + "44");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r + wob), 0, 6.283); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
      if (phase === "ready" && api.state === "play") { ctx.fillStyle = api.P.text || "#fff"; ctx.font = "600 22px system-ui"; ctx.textAlign = "center"; ctx.fillText("Hold", 0, MAXR + 50); }
    },
  };
})();
