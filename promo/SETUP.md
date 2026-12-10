# Daily Shorts on autopilot: one-time setup (phone friendly)

Once this is set up, **GitHub does everything every day at 7:00 AM India time**, with no Claude and no computer:

1. picks the day's game (the new game while new ones are dropping, then it rotates through all 10),
2. a bot plays **today's daily-challenge level** in a hidden browser and records a 25-second vertical video
   with a hook line, the site link, original music and an end card ("Score to beat: 29"),
3. uploads it to **YouTube Shorts**, and to your **Telegram channel** and **Discord** if you set those up,
4. saves the video on GitHub (Releases) so you can also post it to WhatsApp Status / Instagram from your phone.

Everything is free. You only do the steps below once. Each place is optional: anything you skip is just skipped.

> 📱 Tip for phone: in Chrome, tap ⋮ and tick **Desktop site** for the Google Cloud and GitHub settings pages.

---

## Step 1. Make your YouTube channel (2 min)

1. Open the YouTube app → your picture → **Create a channel**. Name it e.g. **Tap Arcade**.
2. Channel → ✏️ edit → add the link `https://destro0007.github.io/tap-arcade/` and a description like
   "A new free one-tap game every day. Daily challenge: beat the score in today's Short!"

## Step 2. Turn on the free YouTube API (5 min)

1. Open **console.cloud.google.com** and sign in with the same Google account. Accept the terms. No card or billing is needed.
2. Top bar → project picker → **New project** → name `tap-arcade-promo` → **Create**, then select it.
3. ☰ menu → **APIs & Services → Library** → search **YouTube Data API v3** → **Enable**.
4. ☰ → **APIs & Services → OAuth consent screen** (may be called **Google Auth Platform**) → **Get started**:
   - App name `Tap Arcade Uploader`, your email as support email → Next
   - Audience: **External** → Next → your email as contact → agree → **Create**
5. Go to **Audience** → **Publish app** → Confirm. (Status must say **In production**. If it stays on
   "Testing", Google stops the login after 7 days and uploads stop.)
6. Go to **Clients** (or **Credentials → Create credentials → OAuth client ID**):
   - Application type: **Web application**, name `uploader`
   - Under **Authorized redirect URIs** → **Add URI** → paste exactly: `https://developers.google.com/oauthplayground`
   - **Create**. Copy the **Client ID** and **Client secret** into your notes app.

## Step 3. Get the "refresh token" (3 min)

1. Open **https://developers.google.com/oauthplayground**
2. Tap the ⚙️ gear (top right) → tick **Use your own OAuth credentials** → paste the Client ID and Client secret → close.
3. On the left, in the box **Input your own scopes**, paste: `https://www.googleapis.com/auth/youtube.upload`
   → **Authorize APIs**.
4. Pick your Google account, then **pick the Tap Arcade channel** if it asks.
   You'll see "Google hasn't verified this app": tap **Advanced → Go to Tap Arcade Uploader (unsafe)** → **Continue/Allow**.
   (It's your own app, so this is safe.)
5. Back in the playground tap **Exchange authorization code for tokens**. Copy the **Refresh token** (starts with `1//`).

## Step 4. Save the 3 values in GitHub (3 min)

On github.com → repo **tap-arcade** → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Add:

| Name | Value |
|---|---|
| `YT_CLIENT_ID` | Client ID from step 2 |
| `YT_CLIENT_SECRET` | Client secret from step 2 |
| `YT_REFRESH_TOKEN` | Refresh token from step 3 |

Secrets are hidden: nobody (not even you) can read them back, and they never show in logs.

## Step 5. Test it (2 min, then 5 min wait)

GitHub → **Actions** tab → **Daily Short** → **Run workflow** → **Run workflow**.
When it turns green, open the run: the summary shows the YouTube link. The video is also under **Releases** on the repo's main page.

From now on it runs by itself every morning. If a run fails, GitHub emails you.

---

## Optional: Telegram channel (5 min)

A channel lets fans get the new game every morning.

1. Telegram → ✏️ → **New Channel** → name `Tap Arcade Daily` → **Public** → link e.g. `tap_arcade_daily`.
2. Open **@BotFather** → `/newbot` → any name → a username ending in `bot`. Copy the **token** it gives you.
3. Your channel → ✏️/Manage → **Administrators** → **Add admin** → search your bot → allow **Post messages** → Save.
4. Add GitHub secrets: `TELEGRAM_BOT_TOKEN` = the token, `TELEGRAM_CHAT_ID` = `@tap_arcade_daily` (your channel link with @).
5. Share the channel link in your bio, WhatsApp Status and YouTube channel links.

## Optional: Discord (2 min)

Only for **your own** server (posting into other people's servers needs their permission).
Server → channel ⚙️ → **Integrations → Webhooks → New Webhook → Copy Webhook URL** → GitHub secret `DISCORD_WEBHOOK_URL`.

## Optional settings

- Upload as unlisted first to check quality: GitHub → Settings → Secrets and variables → Actions → **Variables** tab →
  new variable `YT_PRIVACY` = `unlisted`. Delete it (or set `public`) when happy.
- Feature a different game now: Run workflow → type a game name (e.g. `ring-lock`), tick **force**.
- Make only the video, post nothing: Run workflow → tick **dry**. The video appears under Releases as `promo-…-test`.
- Change the hook lines and captions: edit `promo/captions.json`.

## Free extras that help (do once)

- **Google Search Console** (search.google.com/search-console) → Add property → URL prefix
  `https://destro0007.github.io/tap-arcade/` → verify with the HTML tag method → **Sitemaps** → submit `sitemap.xml`.
  The site now publishes a sitemap so Google can list every game.
- Pin a comment on your best Short: "Post your score 👇 Play free: destro0007.github.io/tap-arcade".

---

## Troubleshooting

| Problem | Fix |
|---|---|
| YouTube: `invalid_grant` | The app was left in "Testing" or you changed your Google password. Do Step 2.5 (Publish app), then Step 3 again and replace `YT_REFRESH_TOKEN`. |
| YouTube: `quotaExceeded` / `uploadLimitExceeded` | New channels have a daily upload limit. Wait a day; 1 Short a day is normally fine. Verify your channel at youtube.com/verify (free, by SMS) to raise limits. |
| Video uploaded but stays **Private** (the summary shows ⚠️) | Older YouTube rules locked uploads from unaudited API projects to private. Fill the free **YouTube API Services audit form** (support.google.com/youtube/contact/yt_api_form), say it's a personal tool that uploads 1 video a day to your own channel. Meanwhile you can switch each video to Public in the YouTube Studio app. |
| Telegram: `chat not found` / `not enough rights` | The bot must be an **admin** of the channel, and the chat id must start with `@`. |
| Workflow stopped running | Actions tab → Daily Short → **Enable workflow**. (The workflow already makes a tiny commit every ~45 days to stop GitHub pausing it.) |

## Honest expectations

- Automation guarantees **you post every day**. It can't guarantee views: YouTube decides who sees each Short.
  Consistent daily posting for 4 to 8 weeks is usually what gets a new Shorts channel going.
- What helps most and is still in your hands: reply to comments ("Send me your score 👀"), and share the best Short in your WhatsApp groups.
- Things deliberately **not** automated because they would break rules or aren't free: Reddit and Facebook groups
  (bots posting self-promotion get banned), Instagram Reels (the API needs a Business account plus Facebook app review),
  X/Twitter (posting through the API is no longer reliably free). You can post the saved video there by hand in 1 minute.
- The bot plays today's real level; the description says the gameplay is recorded automatically. Don't buy views or use
  view bots: YouTube removes channels for that.
