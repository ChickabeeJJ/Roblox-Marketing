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

## Settings (environment variables)
See `.env.example`. `ADMIN_PASSWORD`, `SESSION_SECRET` and `CRON_SECRET` are required, plus a **private** Vercel Blob store for data. AI runs through Vercel AI Gateway without a key. Set `AGENT_MODEL` to use a different Claude model.

## Develop
`npm install`, then `npm run dev`, `npm test` and `npm run typecheck`. Without a Blob store, data is saved in `.data/`.
