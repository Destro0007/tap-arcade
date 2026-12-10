# Publishing guide for India: from zero rupees to your first payout

This guide is written for a complete beginner. Everything in it is free. Steps marked 👤 need **you**: they involve your identity, bank or tax details, so nobody (and no tool) can do them for you.

> **Be realistic.** Portals pay a share of the ad money your games earn, and that depends on how many people play and how long. Many games earn only a few dollars. A good game can earn steadily for months. Payouts start only after you reach **€100** on CrazyGames or GameDistribution. Quality and fun matter much more than quantity.

---

## 1. Which portal pays the most?

| Portal | Who can join | How you earn | Minimum payout | Paid by |
|---|---|---|---|---|
| **Poki** | Selective. A human team reviews each game, and many are declined | Ad revenue share. Reported: 50/50 on players Poki brings, and 100% on players *you* bring with your own link | not published | Bank wire or PayPal |
| **CrazyGames** | Anyone can submit | Starts as a "Basic Launch" with **no revenue**. If players like the game, it moves to "Full Launch" with ads and a revenue share | €100 (paid monthly, around the 10th) | Tipalti: PayPal or bank wire |
| **GameDistribution** | Anyone can submit | Your game is shown on thousands of partner websites. Reported dev share: 33% of net ad revenue | €100 (paid within ~60 days of the monthly report) | Set up in their dashboard |
| **itch.io** | Anyone | **No ad revenue.** Only "pay what you want" tips. Use it for visibility and feedback | none stated | PayPal or Payoneer |
| **Your own site** (`hub.js`) | You | Shows GameDistribution embeds, which earn through your GameDistribution account | via GameDistribution | via GameDistribution |

**Best plan for the most money:**
1. Play all 10 games and pick your **best 2 or 3**. Ask friends which ones they replay.
2. Send those to **Poki** first, the highest payer. At the same time, send them to **CrazyGames**.
3. Send **all 10** to **GameDistribution**. Each one is a different mechanic, so they aren't duplicates.
4. Put them on **itch.io** and your **own site** for free visibility.
5. **Bring your own players.** Post 15-second gameplay clips on YouTube Shorts and Instagram Reels, and share on Reddit r/WebGames. On Poki, players who come through *your* link earn you more.

---

## 2. Before you start (one time, free)

1. 👤 **Be 18 or older.** Payout accounts need an adult. If you're under 18, a parent must own the accounts.
2. 👤 Have a **PAN card** and an **Indian bank account** in your name, with net banking. Portals pay in euros or US dollars, and your bank or PayPal converts them to rupees.
3. 👤 Make a **PayPal India** account (free) at paypal.com/in, link your bank and PAN, and complete verification (KYC).
   - When money arrives from abroad, PayPal India asks for a **purpose code** (a reason for the payment). Pick the one for software or IT services that matches game ad revenue. PayPal sends the money to your bank in rupees within a few days.
   - Keep PayPal's **FIRA/FIRC** (proof of foreign payment). You'll need it for tax.
4. Install **Node.js LTS** (nodejs.org) and **Google Chrome**. Both are free.
5. Unzip this project, open a terminal in its folder, and run `node tools/serve.js`. Then open http://localhost:8080 and play every game on your phone and your PC.

## 3. Prepare a game for upload

1. In `games/<game>/game.config.json`, set `"author"` to your name or studio name. You can also tweak `tagline` or `difficulty`.
2. Run `node tools/build.js --all` and fix any **WARN** lines. The GameDistribution "gameId" warning is expected until step 6.
3. Run `node tools/covers.js --all` to make cover images in `dist/covers/`. Or open the game with `?cover=1920x1080` and press Download.
4. Write a short description and controls. Example: *"Tap to leap from orbit to orbit. Catch stars to unlock new colours. Play today's Daily Challenge and keep your streak alive!"*
5. Record a **15–30 second gameplay video** on your phone. Poki and CrazyGames like a video, and you'll use it for Reels and Shorts too.

## 4. CrazyGames (open to everyone)

1. 👤 Sign up at the **CrazyGames Developer Portal** (developer.crazygames.com).
2. Click **Submit game**, choose **HTML5**, and upload `dist/zips/<game>-crazygames.zip`.
3. Upload the 3 covers (1920×1080, 800×1200, 800×800). Put only the game title on them, with no "Play now" text and no logos. Our covers follow this rule.
4. The CrazyGames SDK is already wired in: gameplay start/stop events, midgame and rewarded ads, and mute. Use their **preview/QA tool** to check that the ads fire.
5. The game starts in **Basic Launch**, which earns nothing yet. CrazyGames watches how long people play. Good games move to **Full Launch**, and that is when ad money starts.
6. 👤 Under **Payouts**, fill in **Tipalti**: your name exactly as on your PAN, your Indian address, and PayPal or bank wire. Tipalti picks the right **tax form** for you. As an Indian individual, you usually give your PAN as the "foreign tax ID". Choose **USD** for PayPal to avoid extra currency conversion.

## 5. Poki (selective, highest pay)

1. 👤 Apply at **Poki for Developers** (developers.poki.com) and submit your best game with a short pitch and the gameplay video.
2. When they ask for a build, upload `dist/zips/<game>-poki.zip`. The Poki SDK is already wired in: `gameLoadingFinished`, `gameplayStart`/`Stop`, `commercialBreak` and `rewardedBreak`.
3. Poki tests the game with real players. They look at how many players keep playing for 3 minutes or more. If it passes, they ask for small fixes and release it.
4. Poki's rules, already met: 16:9 scaling on all devices, no outside links or ads, works with ad blockers and in incognito, initial download under 8 MB (ours is about 30 KB).
5. 👤 Payment details (wire or PayPal) go in the Poki developer portal once you're accepted.
6. If you hear nothing, don't give up. Improve the game, or send another one later.

## 6. GameDistribution (all 10 games)

1. 👤 Sign up as a **developer** at gamedistribution.com.
2. Create a new game in the dashboard. It gives you a **Game ID**.
3. Paste that ID into `games/<game>/game.config.json` → `"portals": { "gamedistribution": { "gameId": "PASTE-HERE" } }`.
4. Run `node tools/build.js <game> --portals gamedistribution` and upload `dist/zips/<game>-gamedistribution.zip` with the covers and description.
5. After approval, copy the game's **embed URL** into `"embedUrl"` in the same place. Your own website then shows the version that earns money.
6. 👤 Add your payment and tax details in the GameDistribution dashboard.

## 7. itch.io (free visibility, no ads)

1. 👤 Sign up at itch.io → **Upload new project** → Kind: **HTML**.
2. Upload `dist/zips/<game>-web.zip` and tick **"This file will be played in the browser"**. Set the viewport to 960×540 and turn on the **fullscreen button** and **mobile friendly**.
3. Pricing: "No payments" or "Donate". Before you can collect any money, itch.io requires a **tax interview** (Settings → Tax information). Give your PAN as the tax ID, otherwise 30% is withheld.

## 8. Your own daily-games website (GitHub Pages, free)

1. 👤 Create a free GitHub account and a **public** repository named, for example, `tap-arcade`.
2. Upload this whole folder. Use GitHub's "Add file → Upload files" button, or GitHub Desktop.
3. In the repository, go to **Settings → Pages → Source: GitHub Actions**.
4. Edit `release.json` to set `startDate` to the date you want game #1 to appear, and change `siteTitle` if you like.
5. That's it. Every morning at 6:00 AM IST the site rebuilds by itself and the next game appears. You can also run it by hand from the **Actions** tab → "Daily release" → **Run workflow**.
6. Share the link everywhere. Each game has a Daily Challenge and a streak, so ask people to "come back tomorrow and keep your streak".

## 9. Getting players (free marketing)

- **YouTube Shorts / Instagram Reels**: post one 15-second clip per game. Hook in the first 2 seconds ("Can you beat 20?"), then show the link.
- **Reddit**: r/WebGames and r/incremental_games (only when it fits). Read each subreddit's rules first.
- **WhatsApp / Telegram groups**: "Today's daily challenge, beat my score".
- Reply to every comment and fix what players complain about. Portals reward games that people keep playing.

## 10. Tax and money basics (India)

*This isn't professional tax advice. When your earnings grow, talk to a Chartered Accountant (CA).*

- Money from portals is **your income** in India. Report it in your yearly **Income Tax Return (ITR)**, even if it's small.
- Keep a simple sheet: date, portal, amount in € or $, rupees received, and the FIRA/FIRC from PayPal or the bank.
- **GST**: registration is generally needed only when yearly turnover passes **₹20 lakh**. Below that, you usually don't need it.
- Foreign tax forms (W-8BEN or similar in Tipalti/itch.io) mainly stop the other country from **withholding** extra tax. Always give your PAN.

## 11. Timeline you can expect

| When | What happens |
|---|---|
| Day 1–2 | Accounts made, games uploaded to CrazyGames, GameDistribution, itch.io; website live |
| Week 1–3 | Portal reviews. CrazyGames Basic Launch tests; Poki may or may not reply |
| Month 1–3 | First ad earnings on GameDistribution / CrazyGames Full Launch (if games perform) |
| When balance ≥ €100 | First payout to PayPal/bank |

Keep making games. The best earners usually find their hit after several tries, and every new template you add makes the next game faster to build.
