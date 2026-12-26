import type { Account, Platform, Post, Provider, State } from "./types.ts";

export const LIMITS: Record<Platform, number> = { discord: 2000, bluesky: 300, tiktok: 2200, youtube: 5000, instagram: 2200, twitter: 280 };
export const NEEDS_VIDEO: Platform[] = ["tiktok", "youtube", "instagram"];
export const providerFor = (p: Platform): Provider => (p === "discord" || p === "bluesky" ? p : "zernio");

const URLISH = /(?:https?:\/\/|www\.)[^\s<>"')\]]+|\b(?:discord\.gg|bit\.ly|tinyurl\.com|t\.co)\/\S+/gi;
const BANNED: [RegExp, string][] = [
  [/free\s+robux/i, "promises free Robux"],
  [/robux\s+(generator|giveaway)/i, "mentions a Robux generator or giveaway"],
  [/@(everyone|here)\b/i, "pings everyone"],
  [/(like|follow|sub(scribe)?|favou?rite)\b[^.!?\n]{0,40}\b(to|for|and)\s+(get|win|earn|receive)\b/i, "trades likes or follows for rewards"],
  [/\b(dm|message|text)\s+me\b/i, "asks players to message privately"],
  [/\b(official(ly)?\s+(partner|endorsed)|endorsed\s+by|sponsored\s+by)\s*(of|with|by)?\s*roblox/i, "implies Roblox endorses the game"],
];

const clean = (u: string) => u.replace(/[.,!?]+$/, "").replace(/\/$/, "").toLowerCase();

/** Hard rules enforced in code, whatever the AI reviewer says. Returns problems; empty means fine. */
export function problems(caption: string, account: Account | undefined, gameUrl: string): string[] {
  if (!account) return ["its account was removed"];
  const out: string[] = [];
  if (!caption.trim()) out.push("the caption is empty");
  const n = [...caption].length;
  if (n > LIMITS[account.platform]) out.push(`the caption is ${n} characters (limit ${LIMITS[account.platform]})`);
  for (const [re, why] of BANNED) if (re.test(caption)) out.push(why);
  for (const u of caption.match(URLISH) ?? []) if (!gameUrl || clean(u) !== clean(gameUrl)) out.push(`links to ${u}, which isn't your game link`);
  return out;
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Same text on two accounts of one platform, or twice on one account, counts as spam. */
export function isDuplicate(post: Pick<Post, "id" | "accountId" | "caption">, s: State) {
  const platform = s.accounts.find((a) => a.id === post.accountId)?.platform;
  return s.posts.some((p) => p.id !== post.id && !["rejected", "failed"].includes(p.status) && norm(p.caption) === norm(post.caption)
    && s.accounts.find((a) => a.id === p.accountId)?.platform === platform);
}

/** Why an approved post can't go out yet, or null when it can. */
export function blocker(post: Post, s: State, zernioReady: boolean, now = Date.now()): string | null {
  const a = s.accounts.find((x) => x.id === post.accountId);
  if (!a) return "Its account was removed";
  if (!a.enabled) return "This account is switched off";
  if (a.provider === "zernio" && !zernioReady) return "Waiting for Zernio to be connected";
  if (NEEDS_VIDEO.includes(a.platform) && !post.mediaUrl) return "Needs a video link";
  if (a.provider === "bluesky" && post.mediaUrl) return "Bluesky posts are text only here. Remove the media link";
  if (a.platform === "tiktok" && post.approvedBy !== "human") return "TikTok needs you to approve it yourself";
  if (a.platform === "youtube" && !s.settings.madeForKids) return "Answer the YouTube “made for kids” question in Settings";
  const bad = problems(post.caption, a, s.game.url);
  if (bad.length) return `Blocked: ${bad.join("; ")}`;
  if (isDuplicate(post, s)) return "Blocked: the same text is already used on this platform";
  const sent = s.posts.filter((p) => p.accountId === a.id && p.id !== post.id
    && (p.status === "publishing" || (p.postedAt && now - Date.parse(p.postedAt) < 864e5))).length;
  if (sent >= s.settings.postsPerDay) return "Daily limit reached for this account";
  return null;
}
