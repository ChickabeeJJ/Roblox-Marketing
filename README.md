# Launchpad: Roblox marketing team

A private dashboard where seven AI agents plan a Roblox game's marketing each week, write posts, check them, and post the ones you approve.

## How it works
1. **Researcher**, then **Marketing lead**, then **Store page**, **Content**, **Community** and **Revenue** together, then **Reviewer**.
2. Posts wait in the Posts tab. You approve them, or switch on "Skip my approval" in Settings.
3. `/api/cron` runs every 30 minutes. It sends approved posts that are due and starts the weekly run.

## Posting
| Platform | How | Status |
|---|---|---|
| Discord | Channel webhook | Free, works now |
| Bluesky | App password | Free, works now, text only |
| TikTok, YouTube, Instagram, X | Zernio API v2 | Off until `ZERNIO_API_KEY` is set |

Safety rules live in `lib/rules.ts` and apply whatever the AI says: only your game link is allowed, no duplicate text on one platform, no "free Robux" or rewards for likes, and a daily limit per account. A post is sent at most once. Failed posts are never retried automatically.

## Video bot (`bot/`)
Turns raw clips of the 3D Roblox game Element Rag into finished shorts and hands them to Zernio for TikTok and YouTube.
1. Record a clip for an idea in `bot/ideas.json` and name the file after it, like `larp.mp4`. Optional: `larp@10.8.mp4` marks the second the joke lands.
2. Upload it to `bot/clips` on GitHub. The `post-bot` workflow edits it and sends it. Finished videos are also on the run page.
3. It needs the repository secret `ZERNIO_API_KEY`. Without it, videos are edited but not sent.

`bot/config.json`: `mode` is `draft` (you publish from Zernio), `auto` (scheduled at `post_times`) or `off`. `auto` refuses to start until `made_for_kids` and `tiktok_consent` are answered. The research is in `bot/TRENDS.md`.
Each clip is sent once, by its content. This bot and the dashboard's own queue are separate, so don't add the same video to both.

## Settings (environment variables)
See `.env.example`. `ADMIN_PASSWORD`, `SESSION_SECRET` and `CRON_SECRET` are required, plus a **private** Vercel Blob store for data. AI runs through Vercel AI Gateway without a key. Set `AGENT_MODEL` to use a different Claude model.

## Develop
`npm install`, then `npm run dev`, `npm test` and `npm run typecheck`. Without a Blob store, data is saved in `.data/`.
