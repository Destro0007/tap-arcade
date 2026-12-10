# Game Factory

Ten original one-tap browser games, plus a free workflow to make more, package them for game portals with ads, and run your own "new game every day" website.

Everything here is free. You need only **Node.js** (free, nodejs.org) and **Google Chrome** or Edge. There's nothing to `npm install`.

## The 10 games

Each one is a **different mechanic**, not a recolour, so portals see 10 separate games.

| # | Game | Mechanic | Controls |
|---|------|----------|----------|
| 1 | Orbit Leap | Circle a planet, leap off on the tangent, get caught by the next orbit | Tap |
| 2 | Lane Flip Rush | Two lanes, blocks rain down, swap lanes | Tap |
| 3 | Flipside Dash | Run on floor or ceiling, flip gravity past blocks | Tap |
| 4 | Bubble Drift | Float through gaps in coral walls | Hold / release |
| 5 | Ring Lock | Stop a sweeping needle inside a shrinking target | Tap (timing) |
| 6 | Puff Fit | Inflate a bubble and release it inside the target zone | Hold / release |
| 7 | Sort Drop | Throw falling shapes into the bin of their colour; the bins swap | Tap left / right |
| 8 | Core Guard | Reverse a spinning shield to block shots, but let stars in | Tap |
| 9 | Crate Swing | Drop a swinging crate into a moving basket | Tap |
| 10 | Rooftop Hop | Auto-runner over rooftops with a double jump | Tap |

Every game shares these features (in `templates/_shell/`):
- **Ads**: rewarded "watch an ad to continue" plus interstitials between runs, paced so players aren't annoyed. This works with CrazyGames, Poki and GameDistribution.
- **Reasons to come back**: a **Daily Challenge** (the same level for everyone that day), a **daily streak 🔥**, best score, and **stars** that unlock new player colours.
- Mute button, works offline and in incognito mode, phone and desktop, keyboard (Space / arrows).
- No third-party art or sound. Everything is drawn and synthesised in code, so there's **zero copyright risk**.

## Quick start

```bash
node tools/serve.js                 # open http://localhost:8080 and play all 10 (fake ads)
node tools/build.js --all           # builds every game for every portal -> dist/zips/*.zip
node tools/covers.js --all          # cover images 1920x1080, 800x1200, 800x800 -> dist/covers/, link previews -> games/*/og.png
```

The zips in `dist/zips/` are ready to upload. Use `<game>-crazygames.zip` for CrazyGames, `-poki.zip` for Poki, `-gamedistribution.zip` for GameDistribution, and `-web.zip` for itch.io or your own site.

## The workflow

```
new-game.js  ->  games/<slug>/game.config.json   (title, colours, difficulty)
fetch-assets ->  games/<slug>/assets + assets.json (optional CC0 sounds, license recorded)
serve.js     ->  play-test locally
build.js     ->  dist/<slug>/<portal>/ + dist/zips/<slug>-<portal>.zip  (+ automatic checks)
covers.js    ->  dist/covers/*.png
hub.js       ->  site/  (your own website; one new game goes live per day)
```

### Make a new game
```bash
node tools/new-game.js --list                                   # templates and colour themes
node tools/new-game.js "Neon Orbit" --template orbit-hop --theme Neon
```
Then edit `games/neon-orbit/game.config.json`. You can change the title, tagline, colours, and any difficulty number (the defaults are at the top of `templates/<template>/mode.js`).

> ⚠️ **A new theme on an existing template is a *variant*.** That's fine for your own website. But portals reject near-copies, and too many of them can get your account flagged. **Send each portal one game per template.** For more portal games, make a new template (below).

### Make a new template (a new mechanic)
Copy any folder in `templates/` (for example `lane-flip`), change the logic in `mode.js`, and update `template.json`. The comment at the top of `templates/_shell/shell.js` explains the small API (`reset`, `update`, `draw`, `down`, `up`, `revive`). Menus, ads, streaks, sound and stars all work automatically.

### Add free sounds (optional, CC0 only)
```bash
# Freesound (free API key: https://freesound.org/apiv2/apply)
FREESOUND_API_KEY=xxxx node tools/fetch-assets.js orbit-leap --freesound "soft jump" --as tap
# A file you downloaded from Kenney.nl / OpenGameArt after checking the page says CC0
node tools/fetch-assets.js orbit-leap --file ./jump.ogg --as tap --license CC0 --author Kenney --source https://kenney.nl/assets/...
```
The tool **refuses anything that isn't CC0** unless you pass `--allow-by`. It records the author, source page and a file fingerprint in `assets.json`, and every build writes `CREDITS.md`. The sound names are `tap`, `point`, `star` and `die`.

### Automatic checks on every build
Each build warns about: no `index.html` at the root, more than 1,500 files, more than 50 MB, any outside web address (portals block those), a missing GameDistribution game ID, or an asset with no license.

## Your own "new game every day" website (free)

`release.json` sets the release order and a start date. `node tools/hub.js` builds `site/` with the games released so far. The newest game is featured, and a "new game tomorrow" note brings people back.

`.github/workflows/daily.yml` rebuilds and publishes the site **every day at 6:00 AM India time** on **GitHub Pages** (free):
1. Create a free GitHub account and a **public** repository, then upload this folder.
2. Go to **Settings → Pages → Source: GitHub Actions**.
3. The site goes live at `https://destro0007.github.io/tap-arcade/` and updates itself daily. If you rename the repository, change `siteUrl` in `release.json`.

After 10 days all 10 games are out. To keep the daily drops going, add variants (`new-game.js` with a new theme) and append them to `release.json`. Every game's Daily Challenge also changes every day by itself.

**Ads on your own site:**
1. **GameDistribution embeds (free, works on github.io):** when a game is approved on GameDistribution, put its embed link in `game.config.json → portals.gamedistribution.embedUrl`. The site then shows that version, and its ads earn money for your GameDistribution account.
2. **Google AdSense (later):** AdSense needs approval and a site on your own domain. A `.com` costs about ₹800 a year, or about ₹100 for some `.in`/`.xyz` offers. Once you're approved, put `ca-pub-…` and a slot ID in `release.json → adsense`. Ad boxes then appear on the home page only, never over a game, and `ads.txt` is created automatically.

**Viral features:** "Challenge a friend" sharing, "beat my score" links, daily-challenge result sharing, and big link previews. See **MARKETING.md** for those plus a daily posting plan with ready-made captions for every game.

**Daily Shorts on autopilot:** `.github/workflows/promo.yml` runs every day at 7:00 AM India time. A bot plays today's daily-challenge level, records a vertical Short with music and the site link (`tools/promo.js`), and posts it to YouTube Shorts, Telegram and Discord (`tools/post.js`). One-time setup from a phone: **promo/SETUP.md**. Try it locally: `node tools/promo.js` (needs Playwright + ffmpeg) → `dist/promo/short.mp4`.

See **PUBLISHING_GUIDE_INDIA.md** for the step-by-step publishing and payment guide.

## Folder map
```
templates/_shell/   shared menus, ads hooks, daily challenge, streaks, audio (index.html, shell.js, style.css, themes.json)
templates/<name>/   one mechanic each: mode.js + template.json
shared/ads.js       CrazyGames / Poki / GameDistribution / no-ads / mock ad layer
games/<slug>/       one folder per game: game.config.json, assets.json, assets/
tools/              new-game, fetch-assets, build, check, credits, covers, serve, hub, zip
release.json        daily release order for your website
```
