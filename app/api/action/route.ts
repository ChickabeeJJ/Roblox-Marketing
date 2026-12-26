import { after } from "next/server";
import { z } from "zod";
import { claimRun, runTeam } from "../../../lib/agents.ts";
import { id, publishDue } from "../../../lib/publish.ts";
import { isDuplicate, problems, providerFor } from "../../../lib/rules.ts";
import { readState, update } from "../../../lib/store.ts";
import { emptyState, PLATFORMS, type State } from "../../../lib/types.ts";
import { signedIn, view } from "../../../lib/view.ts";

export const maxDuration = 300;

const text = (n: number) => z.string().trim().max(n);
const https = text(1000).refine((u) => !u || /^https:\/\/[^\s]+$/.test(u), "Links must start with https://");
const Action = z.discriminatedUnion("type", [
  z.object({ type: z.literal("game"), game: z.object({ name: text(100), url: https, genre: text(100), audience: text(200), pitch: text(1500), stats: text(4000), notes: text(4000) }) }),
  z.object({ type: z.literal("settings"), settings: z.object({
    autopilot: z.boolean(), runDay: z.number().int().min(0).max(6), autoApprove: z.boolean(), posting: z.boolean(),
    postsPerDay: z.number().int().min(1).max(5), madeForKids: z.enum(["", "yes", "no"]), reinvestPercent: z.number().min(0).max(100), runsPerMonth: z.number().int().min(1).max(31) }).partial() }),
  z.object({ type: z.literal("account.add"), name: text(60).min(1, "Give the account a name"), platform: z.enum(PLATFORMS), role: text(200), ref: text(200), secret: text(500) }),
  z.object({ type: z.literal("account.toggle"), id: z.string() }),
  z.object({ type: z.literal("account.remove"), id: z.string() }),
  z.object({ type: z.literal("post.add"), accountId: z.string(), caption: text(5000).min(1, "Write a caption"), mediaUrl: https, scheduledFor: z.iso.datetime() }),
  z.object({ type: z.literal("post.save"), id: z.string(), caption: text(5000), mediaUrl: https, scheduledFor: z.iso.datetime() }),
  z.object({ type: z.literal("post.status"), id: z.string(), status: z.enum(["approved", "rejected", "review"]) }),
  z.object({ type: z.literal("post.now"), id: z.string() }),
  z.object({ type: z.literal("ledger.add"), kind: z.enum(["earned", "ads"]), robux: z.number().int().min(1).max(1e9), note: text(200) }),
  z.object({ type: z.literal("ledger.remove"), id: z.string() }),
  z.object({ type: z.literal("run") }),
  z.object({ type: z.literal("reset") }),
]);

class Refused extends Error {}
const refuse = (m: string): never => { throw new Refused(m); };
const find = <T extends { id: string }>(list: T[], key: string): T => list.find((x) => x.id === key) ?? refuse("That item no longer exists.");
const editable = (s: State, key: string) => {
  const p = find(s.posts, key);
  if (p.status === "publishing" || p.status === "posted") refuse("This post has already gone out.");
  return p;
};
const vet = (s: State, p: State["posts"][number]) => {
  const bad = problems(p.caption, s.accounts.find((a) => a.id === p.accountId), s.game.url);
  if (bad.length) refuse(`Can't approve this: ${bad.join("; ")}.`);
  if (isDuplicate(p, s)) refuse("The same text is already used on this platform. Change it so it doesn't look like spam.");
};

export async function POST(req: Request) {
  if (!(await signedIn())) return Response.json({ error: "Please sign in." }, { status: 401 });
  if (!req.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "Bad request" }, { status: 415 });
  const parsed = Action.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const a = parsed.data;
  try {
    if (a.type === "run") {
      const { runId, error } = await claimRun("manual");
      if (!runId) return Response.json({ error }, { status: 409 });
      after(() => runTeam(runId));
    } else if (a.type === "post.now") {
      const { sent } = await publishDue({ onlyId: a.id });
      const p = (await readState()).posts.find((x) => x.id === a.id);
      if (!sent) refuse(p?.status === "failed" ? `It didn't post: ${p.result}` : "It isn't ready to post. Check the note on the post.");
    } else await update((s) => {
      switch (a.type) {
        case "reset": Object.assign(s, emptyState()); break;
        case "game": s.game = a.game; break;
        case "settings": Object.assign(s.settings, a.settings); break;
        case "account.add": {
          const provider = providerFor(a.platform);
          if (provider === "discord" && !/^https:\/\/(?:\w+\.)?discord\.com\/api\/webhooks\/\d+\/[\w-]+$/.test(a.secret)) refuse("That isn't a Discord webhook link.");
          if (provider === "bluesky" && (!/^[a-z0-9.-]+\.[a-z]+$/i.test(a.ref) || !/^[a-z0-9]{4}(-[a-z0-9]{4}){3}$/i.test(a.secret))) refuse("Enter your full handle (like name.bsky.social) and an app password, not your main password.");
          if (provider === "zernio" && !a.ref) refuse("Enter the Zernio account ID.");
          if (s.accounts.some((x) => x.platform === a.platform) && !a.role) refuse("You already have an account on this platform. Describe what makes this one different.");
          s.accounts.push({ id: id(), name: a.name, platform: a.platform, provider, role: a.role, ref: a.ref, secret: provider === "zernio" ? "" : a.secret, enabled: true });
          break;
        }
        case "account.toggle": { const x = find(s.accounts, a.id); x.enabled = !x.enabled; break; }
        case "account.remove": s.accounts = s.accounts.filter((x) => x.id !== a.id); break;
        case "post.add":
          find(s.accounts, a.accountId);
          s.posts.unshift({ id: id(), accountId: a.accountId, caption: a.caption, script: "", mediaUrl: a.mediaUrl, scheduledFor: a.scheduledFor, status: "review", approvedBy: "", check: { pass: true, notes: "Written by you" }, createdAt: new Date().toISOString() });
          break;
        case "post.save": {
          const p = editable(s, a.id);
          // An edited post needs a fresh decision.
          Object.assign(p, { caption: a.caption, mediaUrl: a.mediaUrl, scheduledFor: a.scheduledFor, status: "review", approvedBy: "", check: { pass: true, notes: "Edited by you" }, result: undefined });
          break;
        }
        case "post.status": {
          const p = editable(s, a.id);
          if (a.status === "approved") { vet(s, p); p.approvedBy = "human"; } else p.approvedBy = "";
          p.status = a.status;
          break;
        }
        case "ledger.add": s.ledger.unshift({ id: id(), date: new Date().toISOString().slice(0, 10), kind: a.kind, robux: a.robux, note: a.note }); break;
        case "ledger.remove": s.ledger = s.ledger.filter((l) => l.id !== a.id); break;
      }
    });
    return Response.json(view(await readState()));
  } catch (e) {
    if (e instanceof Refused) return Response.json({ error: e.message }, { status: 409 });
    console.error(e);
    return Response.json({ error: "Something went wrong saving that. Try again." }, { status: 500 });
  }
}
