import { randomUUID } from "node:crypto";
import { readState, update } from "./store.ts";
import { blocker } from "./rules.ts";
import type { Account, Post, State } from "./types.ts";

export const zernioReady = () => Boolean(process.env.ZERNIO_API_KEY);
const STUCK_MS = 10 * 60e3;

async function call(url: string, init: RequestInit) {
  const r = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(45_000) });
  const text = await r.text();
  // Never include the URL: a Discord webhook URL is itself a secret.
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}
const json = (body: unknown, headers: Record<string, string> = {}): RequestInit =>
  ({ method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

/** Bluesky needs byte offsets to make links clickable. */
export function linkFacets(text: string) {
  return [...text.matchAll(/https?:\/\/[^\s]+/g)].map((m) => {
    const uri = m[0].replace(/[.,!?)]+$/, "");
    const byteStart = Buffer.byteLength(text.slice(0, m.index));
    return { index: { byteStart, byteEnd: byteStart + Buffer.byteLength(uri) }, features: [{ $type: "app.bsky.richtext.facet#link", uri }] };
  });
}

export function zernioBody(p: Post, a: Account, s: State) {
  const platformOptions =
    a.platform === "tiktok" ? { privacyLevel: "PUBLIC_TO_EVERYONE", commercialContentType: "brand_organic", contentPreviewConfirmed: true, expressConsentGiven: true }
    : a.platform === "youtube" ? { title: p.caption.split("\n")[0].slice(0, 100), categoryId: "20", madeForKids: s.settings.madeForKids === "yes" }
    : undefined;
  return {
    content: p.caption, publishNow: true, externalId: p.id,
    ...(p.mediaUrl ? { mediaItems: [{ url: p.mediaUrl, ...(["tiktok", "youtube", "instagram"].includes(a.platform) ? { type: "video" } : {}) }] } : {}),
    platforms: [{ platform: a.platform, accountId: a.ref, ...(platformOptions ? { platformOptions } : {}) }],
  };
}

async function send(p: Post, a: Account, s: State): Promise<{ result: string; url?: string }> {
  if (a.provider === "discord") {
    const m = await call(`${a.secret}?wait=true`, json({ content: p.caption + (p.mediaUrl ? `\n${p.mediaUrl}` : ""), allowed_mentions: { parse: [] } }));
    return { result: `Posted to Discord (message ${m.id})` };
  }
  if (a.provider === "bluesky") {
    const base = "https://bsky.social/xrpc/";
    const sess = await call(base + "com.atproto.server.createSession", json({ identifier: a.ref, password: a.secret }));
    const rec = await call(base + "com.atproto.repo.createRecord", json({
      repo: sess.did, collection: "app.bsky.feed.post",
      record: { $type: "app.bsky.feed.post", text: p.caption, facets: linkFacets(p.caption), createdAt: new Date().toISOString() },
    }, { authorization: `Bearer ${sess.accessJwt}` }));
    return { result: "Posted to Bluesky", url: `https://bsky.app/profile/${sess.did}/post/${String(rec.uri).split("/").pop()}` };
  }
  const r = await call("https://api.zernio.com/v2/posts", json(zernioBody(p, a, s), {
    authorization: `Bearer ${process.env.ZERNIO_API_KEY}`, "idempotency-key": p.id,
  }));
  return { result: `Handed to Zernio (${r.status ?? "accepted"}, post ${r.id})` };
}

/**
 * Sends approved posts that are due. Each post is claimed in storage first, so it goes out at most once
 * even if two runs overlap. Failures are never retried automatically: the post may have gone out.
 */
export async function publishDue(opts: { onlyId?: string } = {}) {
  const now = Date.now();
  const s = await readState();
  const stuck = s.posts.some((p) => p.status === "publishing" && now - Date.parse(p.claimedAt!) > STUCK_MS);
  const ready = (st: State) => st.posts.filter((p) => p.status === "approved" && (opts.onlyId ? p.id === opts.onlyId : Date.parse(p.scheduledFor) <= now)
    && !blocker(p, st, zernioReady(), now));
  if (!s.settings.posting && !opts.onlyId && !stuck) return { sent: 0 };
  if (!ready(s).length && !stuck) return { sent: 0 };

  let sent = 0;
  for (let i = 0; i < 10; i++) {
    const job = await update((st) => {
      for (const p of st.posts) if (p.status === "publishing" && now - Date.parse(p.claimedAt!) > STUCK_MS) {
        p.status = "failed"; p.result = "It's unclear whether this went out. Check the account before trying again.";
      }
      if (!st.settings.posting && !opts.onlyId) return null;
      const p = ready(st)[0];
      if (!p) return null;
      p.status = "publishing"; p.claimedAt = new Date().toISOString();
      return structuredClone({ post: p, account: st.accounts.find((a) => a.id === p.accountId)!, state: st });
    });
    if (!job) break;
    let patch: Partial<Post>;
    try {
      patch = { status: "posted", postedAt: new Date().toISOString(), ...(await send(job.post, job.account, job.state)) };
      sent++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      patch = { status: "failed", result: `${msg}. Check the account before trying again.` };
    }
    await update((st) => { const p = st.posts.find((x) => x.id === job.post.id); if (p) Object.assign(p, patch); });
    if (opts.onlyId) break;
  }
  return { sent };
}

export const id = () => randomUUID().slice(0, 12);
