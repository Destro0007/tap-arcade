/*
 * ads.js — one small ad/platform layer for every portal.
 *
 * The game only ever calls:
 *   Ads.init()            -> Promise (call once while loading)
 *   Ads.loadingDone()     -> loading screen finished
 *   Ads.gameplayStart()   -> player is actively playing
 *   Ads.gameplayStop()    -> player is in a menu / game over
 *   Ads.interstitial()    -> Promise<void>     (break between runs)
 *   Ads.rewarded()        -> Promise<boolean>  (true = give the reward)
 *   Ads.onPause / Ads.onResume  -> set by the game to mute + pause
 *
 * The build script sets window.__PORTAL__ to one of:
 *   "crazygames" | "poki" | "gamedistribution" | "web" | "mock"
 * and adds the right SDK <script> tag. "web" = no ads (itch.io, your hub
 * before you are approved by an ad network). "mock" = fake ads for testing.
 */
(function () {
  var portal = window.__PORTAL__ || "mock";
  var cfg = window.GAME_CONFIG || {};
  var Ads = {
    portal: portal,
    onPause: function () {},
    onResume: function () {},
    _playing: false,
  };

  function pause() { try { Ads.onPause(); } catch (e) {} }
  function resume() { try { Ads.onResume(); } catch (e) {} }

  // ---------- CrazyGames (SDK v3; docs: docs.crazygames.com, html5-v3) ----------
  var CG = {
    init: function () {
      if (!window.CrazyGames) return Promise.resolve();
      return window.CrazyGames.SDK.init().then(function () {
        try { window.CrazyGames.SDK.game.loadingStart(); } catch (e) {}
      });
    },
    loadingDone: function () { try { window.CrazyGames.SDK.game.loadingStop(); } catch (e) {} },
    gameplayStart: function () { try { window.CrazyGames.SDK.game.gameplayStart(); } catch (e) {} },
    gameplayStop: function () { try { window.CrazyGames.SDK.game.gameplayStop(); } catch (e) {} },
    _ad: function (type) {
      return new Promise(function (res) {
        if (!window.CrazyGames) return res(false);
        var started = false;
        window.CrazyGames.SDK.ad.requestAd(type, {
          adStarted: function () { started = true; pause(); },
          adFinished: function () { resume(); res(true); },
          adError: function () { if (started) resume(); res(false); },
        });
      });
    },
    interstitial: function () { return CG._ad("midgame").then(function () {}); },
    rewarded: function () { return CG._ad("rewarded"); },
  };

  // ---------- Poki (docs: sdk.poki.com, html5) ----------
  var PK = {
    init: function () {
      if (!window.PokiSDK) return Promise.resolve();
      return window.PokiSDK.init().catch(function () {});
    },
    loadingDone: function () { try { window.PokiSDK.gameLoadingFinished(); } catch (e) {} },
    gameplayStart: function () { try { window.PokiSDK.gameplayStart(); } catch (e) {} },
    gameplayStop: function () { try { window.PokiSDK.gameplayStop(); } catch (e) {} },
    interstitial: function () {
      if (!window.PokiSDK) return Promise.resolve();
      return window.PokiSDK.commercialBreak(pause).then(resume, resume);
    },
    rewarded: function () {
      if (!window.PokiSDK) return Promise.resolve(false);
      return window.PokiSDK.rewardedBreak(pause).then(
        function (ok) { resume(); return !!ok; },
        function () { resume(); return false; }
      );
    },
  };

  // ---------- GameDistribution (docs: GameDistribution GD-HTML5 wiki on GitHub) ----------
  // GD_OPTIONS must exist before the SDK script loads; build.js writes it into index.html.
  var gdRewardGranted = false;
  window.__gdEvent = function (event) {
    if (event.name === "SDK_GAME_PAUSE") pause();
    if (event.name === "SDK_GAME_START") resume();
    if (event.name === "SDK_REWARDED_WATCH_COMPLETE") gdRewardGranted = true;
  };
  var GD = {
    init: function () { return Promise.resolve(); },
    loadingDone: function () {},
    gameplayStart: function () {},
    gameplayStop: function () {},
    interstitial: function () {
      if (typeof gdsdk === "undefined" || !gdsdk.showAd) return Promise.resolve();
      return Promise.resolve(gdsdk.showAd()).catch(function () {}).then(resume);
    },
    rewarded: function () {
      if (typeof gdsdk === "undefined" || !gdsdk.showAd) return Promise.resolve(false);
      gdRewardGranted = false;
      return Promise.resolve(gdsdk.preloadAd ? gdsdk.preloadAd("rewarded") : null)
        .then(function () { return gdsdk.showAd("rewarded"); })
        .then(function () { resume(); return gdRewardGranted; })
        .catch(function () { resume(); return false; });
    },
  };

  // ---------- No ads (itch.io / own site without an ad network yet) ----------
  var NONE = {
    init: function () { return Promise.resolve(); },
    loadingDone: function () {}, gameplayStart: function () {}, gameplayStop: function () {},
    interstitial: function () { return Promise.resolve(); },
    // With no ads, the "watch ad to continue" button is hidden (see Ads.hasRewarded).
    rewarded: function () { return Promise.resolve(false); },
  };

  // ---------- Mock: fake 1.5 s ad, for local testing ----------
  function mockAd(label, reward) {
    return new Promise(function (res) {
      pause();
      var d = document.createElement("div");
      d.style.cssText = "position:fixed;inset:0;background:#000d;color:#fff;display:flex;" +
        "align-items:center;justify-content:center;font:20px sans-serif;z-index:99";
      d.textContent = "[mock " + label + " ad]";
      document.body.appendChild(d);
      setTimeout(function () { d.remove(); resume(); res(reward); }, 1500);
    });
  }
  var MOCK = {
    init: function () { return Promise.resolve(); },
    loadingDone: function () {}, gameplayStart: function () {}, gameplayStop: function () {},
    interstitial: function () { return mockAd("interstitial", undefined); },
    rewarded: function () { return mockAd("rewarded", true); },
  };

  var impl = { crazygames: CG, poki: PK, gamedistribution: GD, web: NONE, mock: MOCK }[portal] || NONE;

  Ads.hasRewarded = portal !== "web";
  Ads.init = function () { return impl.init().catch(function () {}); };
  Ads.loadingDone = function () { impl.loadingDone(); };
  Ads.gameplayStart = function () { if (!Ads._playing) { Ads._playing = true; impl.gameplayStart(); } };
  Ads.gameplayStop = function () { if (Ads._playing) { Ads._playing = false; impl.gameplayStop(); } };

  // Client-side pacing on top of the portal's own pacing: at most one
  // interstitial per `minSecondsBetween`, and only every Nth game over.
  var lastAd = Date.now();
  var runs = 0;
  var pacing = (cfg.ads || {});
  Ads.maybeInterstitial = function () {
    runs++;
    var everyN = pacing.interstitialEveryNRuns || 3;
    var minGap = (pacing.minSecondsBetween || 60) * 1000;
    if (runs % everyN !== 0 || Date.now() - lastAd < minGap) return Promise.resolve();
    lastAd = Date.now();
    return impl.interstitial();
  };
  Ads.rewarded = function () {
    return impl.rewarded().then(function (ok) { lastAd = Date.now(); return ok; });
  };

  window.Ads = Ads;
})();
