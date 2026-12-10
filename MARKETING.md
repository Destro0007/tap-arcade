# Making the games spread (free)

Ads pay per player, so more players means more money. Here's how the project brings players in for free.

## Built into every game (on your own website)

- **📤 Challenge a friend**: after a run, the player types a name and taps share. WhatsApp, Instagram or any app opens with *"I scored 23 in Orbit Leap! 🏆 Can you beat me?"* and a link.
- **Challenge links**: the friend who opens that link sees *"🏆 Gulzar scored 23. Can you beat it?"*. Their game shows "Target 23" and celebrates with *"You beat Gulzar! 🎉"*, and then they share it back. This back-and-forth is what makes a game spread.
- **Daily challenge share**: *"Ring Lock daily challenge 2026-12-12: 31 points 🔥5"*. People post these the way they post Wordle results.
- **Link previews**: every shared link shows a big game picture in WhatsApp, Telegram, X and Facebook (`games/<slug>/og.png`, made by `node tools/covers.js`).
- **Share buttons** on the home page and on every game page.

On CrazyGames, Poki and GameDistribution, the share button is switched off automatically because those portals forbid links to outside sites. There, the daily challenge and streak bring people back instead.

## Automatic daily Short (0 minutes a day)

The **Daily Short** GitHub workflow now records, edits and posts a Short every morning by itself (YouTube, Telegram, Discord). Set it up once with **promo/SETUP.md**. The manual plan below is still useful for Instagram and WhatsApp: download the day's video from the repo's **Releases**.

## Daily posting plan (15 minutes a day)

1. **Record**: use your phone's screen recorder to record 20 seconds of today's game, with a near-miss and a high score.
2. **Post the same clip** to YouTube Shorts, Instagram Reels, and your WhatsApp Status.
3. **Hook in the first 2 seconds** (text on screen): "Only 1% get past 20", "My mom beat me at this", "Tap ONCE. That's it."
4. **Pinned comment / bio link**: your site link, `https://destro0007.github.io/tap-arcade/`.
5. **Reply** to every comment with "Send me your score 👀".

## Ready-to-post captions

| Game | On-screen hook | Caption |
|---|---|---|
| Orbit Leap | "Tap at the PERFECT moment 🪐" | One tap to jump between planets. My best is 34, beat it 👇 #webgame #onetap #satisfying |
| Lane Flip Rush | "Left. Right. Left. DON'T BLINK" | Two lanes, zero mercy. How far can you get? #reflex #mobilegame |
| Flipside Dash | "Gravity is optional 🙃" | Tap to flip to the ceiling. Sounds easy… #gaming #challenge |
| Bubble Drift | "Hold… hold… LET GO" | Most relaxing game until the gaps get tiny 🫧 #relaxing #oddlysatisfying |
| Ring Lock | "Stop it in the zone 🎯" | Every hit makes it faster. Comment your score! #timing #reactiontest |
| Puff Fit | "PERFECT ✨" | Inflate it just right. Too big = POP 💥 #satisfying #game |
| Sort Drop | "The bins SWAP 😱" | Sort the colours… until the bins switch sides. #braingame #focus |
| Core Guard | "Block the red, let the stars in ⭐" | One button. Pure panic. #arcade #onetap |
| Crate Swing | "Timing is everything 📦" | Drop the crate into the moving basket. 10 in a row? #physics #timinggame |
| Rooftop Hop | "Double jump saves lives 🏙️" | Run, jump, don't look down. #runner #mobilegame |

Hashtags that suit all of them: `#indiegame #html5game #browsergame #playfree #dailychallenge #gamedev`

## Free places to share (read each one's rules first)

- Reddit: r/WebGames, r/playmygame, and r/IndieGaming (Fridays are for showing off games)
- itch.io devlogs (post one per game)
- Your college/office WhatsApp groups: "Daily challenge, top scorer today wins bragging rights"
- Discord servers for casual games, in their self-promo channels

## What not to do

- Don't buy followers, use bots, or click your own ads. Portals and ad networks **ban accounts and keep the money** for fake traffic.
- Don't spam the same post in many groups. Post once, reply often.
