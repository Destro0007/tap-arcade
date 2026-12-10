// DROP CATCH: a crate swings on a rope. Tap to cut the rope and land it in the moving basket.
window.GameMode = (function () {
  var L = 170, pivotY, th, om, box, bx, bdir, bw, waitT, stacked;
  function swingSpeed(api) { return Math.min(api.D.maxSwing, api.D.swing + api.score * api.D.swingGain); }
  function newBox() { box = { attached: true, x: 0, y: 0, vx: 0, vy: 0, star: false }; }
  return {
    tagline: "Tap to drop. Land it in the basket.",
    defaults: { swing: 2.2, swingGain: 0.04, maxSwing: 3.6, amp: 0.9, basket: 120, minBasket: 62, basketShrink: 2, bSpeed: 90, bSpeedGain: 6, maxBSpeed: 300, gravity: 1400, starChance: 0.25 },
    reset: function (api) { pivotY = -api.halfH + 30; th = 0; bx = 0; bdir = 1; waitT = 0; stacked = 0; newBox(); box.star = false; },
    idle: function (dt, api) { th = Math.sin(api.t * 2.2) * 0.9; pivotY = -api.halfH + 30; box.x = Math.sin(th) * L; box.y = pivotY + Math.cos(th) * L; },
    update: function (dt, api) {
      var D = api.D; pivotY = -api.halfH + 30;
      bw = Math.max(D.minBasket, D.basket - api.score * D.basketShrink);
      var lim = Math.min(api.halfW, 200) - bw / 2;
      bx += bdir * Math.min(D.maxBSpeed, D.bSpeed + api.score * D.bSpeedGain) * dt;
      if (bx > lim) { bx = lim; bdir = -1; } if (bx < -lim) { bx = -lim; bdir = 1; }
      var by = api.halfH - 60;
      var w = swingSpeed(api), phase = api.t * w;
      th = Math.sin(phase) * D.amp;
      if (box.attached) {
        var dth = D.amp * Math.cos(phase) * w;   // exact swing velocity, no frame jumps
        box.x = Math.sin(th) * L; box.y = pivotY + Math.cos(th) * L;
        box.vx = L * Math.cos(th) * dth; box.vy = -L * Math.sin(th) * dth;
      } else if (!box.landed) {
        box.vy += D.gravity * dt; box.x += box.vx * dt; box.y += box.vy * dt;
        if (Math.abs(box.x) > api.halfW + 80) { box.landed = true; box.gone = true; api.die(); return; }
        if (box.y + 18 >= by - 20) {
          if (Math.abs(box.x - bx) < bw / 2 - 8) { box.landed = true; box.y = by - 38; if (box.star) api.star(box.x, box.y); api.addScore(1, box.x, box.y); stacked++; waitT = 0.35; }
          else { api.burst(box.x, box.y, api.skinColor(), 30); box.landed = true; box.gone = true; api.die(); }
        }
      } else if ((waitT -= dt) <= 0 && !box.gone) { newBox(); box.star = api.rng() < D.starChance; }
    },
    down: function (x, y, api) { if (box.attached) { box.attached = false; api.sfx("tap"); } },
    revive: function (api) { newBox(); },
    draw: function (ctx, api) {
      var by = api.halfH - 60, c = api.skinColor();
      ctx.fillStyle = api.P.text || "#fff"; ctx.beginPath(); ctx.arc(0, pivotY, 6, 0, 6.283); ctx.fill();
      if (box.attached) { ctx.strokeStyle = "#ffffffaa"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, pivotY); ctx.lineTo(box.x, box.y); ctx.stroke(); }
      var bwid = bw || api.D.basket;
      ctx.fillStyle = api.P.accent || "#6cf";
      ctx.beginPath(); ctx.moveTo(bx - bwid / 2, by - 20); ctx.lineTo(bx + bwid / 2, by - 20); ctx.lineTo(bx + bwid / 2 - 12, by + 24); ctx.lineTo(bx - bwid / 2 + 12, by + 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#0003"; for (var i = -bwid / 2 + 14; i < bwid / 2 - 10; i += 14) ctx.fillRect(bx + i, by - 16, 4, 36);
      if (!box.gone && !(box.landed && waitT <= 0)) {
        ctx.save(); ctx.translate(box.x, box.y); ctx.rotate(box.attached ? -th : 0);
        ctx.fillStyle = c; ctx.fillRect(-18, -18, 36, 36); ctx.strokeStyle = "#0005"; ctx.lineWidth = 3; ctx.strokeRect(-18, -18, 36, 36);
        ctx.beginPath(); ctx.moveTo(-18, -18); ctx.lineTo(18, 18); ctx.moveTo(18, -18); ctx.lineTo(-18, 18); ctx.stroke();
        if (box.star) { ctx.fillStyle = api.P.star; api.star5(0, 0, 10, 0); }
        ctx.restore();
      }
    },
  };
})();
