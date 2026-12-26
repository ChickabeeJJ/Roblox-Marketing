import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { beforeEach, test } from "node:test";
import { newSession, validCron, validSession } from "../lib/auth.ts";
import { countsTowardLimit, scheduleDue } from "../lib/agents.ts";
import { linkFacets, publishDue, zernioBody } from "../lib/publish.ts";
import { blocker, isDuplicate, problems } from "../lib/rules.ts";
import { readState, strongEtag, update } from "../lib/store.ts";
import { emptyState, type Account, type Post, type State } from "../lib/types.ts";

process.chdir(mkdtempSync(tmpdir() + "/rm-"));
Object.assign(process.env, { ADMIN_PASSWORD: "pw", SESSION_SECRET: "s", CRON_SECRET: "c" });
for (const k of ["VERCEL", "BLOB_STORE_ID", "BLOB_READ_WRITE_TOKEN", "ZERNIO_API_KEY"]) delete process.env[k];

const URL_ = "https://www.roblox.com/games/1/My-Game";
const acct = (o: Partial<Account> = {}): Account => ({ id: "a", name: "Main", platform: "discord", provider: "discord", role: "", ref: "", secret: "https://discord.com/api/webhooks/1/x", enabled: true, ...o });
const post = (o: Partial<Post> = {}): Post => ({ id: "p", accountId: "a", caption: "New map is out", script: "", mediaUrl: "", scheduledFor: "2020-01-01T00:00:00Z", status: "approved", approvedBy: "human", check: { pass: true, notes: "" }, createdAt: "2020-01-01T00:00:00Z", ...o });
const seed = (o: Partial<State>) => update((s) => { Object.assign(s, emptyState(), o); });
let sent: { url: string; body: any }[] = [], status = 200;
beforeEach(() => {
  sent = []; status = 200;
  globalThis.fetch = (async (url: string, init: RequestInit) => { await new Promise((r) => setTimeout(r, 5)); sent.push({ url, body: JSON.parse(String(init.body)) }); return new Response(JSON.stringify({ id: "m1" }), { status }); }) as typeof fetch;
});
const on = { ...emptyState().settings, posting: true };

test("sessions and cron reject forgeries", () => {
  const t = newSession();
  assert.ok(validSession(t));
  assert.ok(!validSession(t.replace(/.$/, (c) => (c === "0" ? "1" : "0"))));
  assert.ok(!validSession(newSession(0)));
  assert.ok(!validSession("9999999999999."));
  assert.ok(validCron("Bearer c")); assert.ok(!validCron("Bearer ")); assert.ok(!validCron(null));
});

test("hard rules catch unsafe captions", () => {
  assert.deepEqual(problems(`Play now ${URL_}!`, acct(), URL_), []);
  for (const bad of ["Get FREE Robux", "Like and follow to win a prize", "hey @everyone", "join discord.gg/abc", "https://evil.example/x", "x".repeat(2001)])
    assert.ok(problems(bad, acct(), URL_).length, bad.slice(0, 40));
});

test("duplicates are blocked across accounts on one platform", () => {
  const s = { ...emptyState(), accounts: [acct(), acct({ id: "b" })], posts: [post(), post({ id: "q", accountId: "b", caption: "new map is out!" })] };
  assert.ok(isDuplicate(s.posts[1], s));
});

test("nothing is sent while automatic posting is off", async () => {
  await seed({ accounts: [acct()], posts: [post()] });
  assert.equal((await publishDue()).sent, 0); assert.equal(sent.length, 0);
});

test("overlapping runs send a post once", async () => {
  await seed({ accounts: [acct()], posts: [post()], settings: on });
  await Promise.all([publishDue(), publishDue(), publishDue()]);
  assert.equal(sent.length, 1);
  assert.deepEqual(sent[0].body.allowed_mentions, { parse: [] });
  assert.equal((await readState()).posts[0].status, "posted");
});

test("unapproved, future and over-limit posts stay put", async () => {
  await seed({ accounts: [acct()], settings: on, posts: [post({ id: "1", status: "review" }), post({ id: "2", caption: "later", scheduledFor: "2999-01-01T00:00:00Z" }), post({ id: "3", caption: "one" }), post({ id: "4", caption: "two" })] });
  await publishDue();
  assert.equal(sent.length, 1);
});

test("a failed post is not retried and doesn't leak the webhook", async () => {
  status = 500;
  await seed({ accounts: [acct()], posts: [post()], settings: on });
  await publishDue(); await publishDue();
  const p = (await readState()).posts[0];
  assert.equal(sent.length, 1); assert.equal(p.status, "failed"); assert.ok(!p.result!.includes("webhooks"));
});

test("Zernio stays off without a key, and platform consent is enforced", () => {
  const tk = acct({ platform: "tiktok", provider: "zernio", ref: "z" });
  const s = { ...emptyState(), accounts: [tk], posts: [] as Post[] };
  const p = post({ mediaUrl: "https://x.example/v.mp4" });
  assert.match(blocker(p, s, false)!, /Zernio/);
  assert.match(blocker({ ...p, approvedBy: "auto" }, s, true)!, /approve/);
  assert.equal(blocker(p, s, true), null);
  assert.equal(zernioBody(p, tk, s).platforms[0].accountId, "z");
  tk.platform = "youtube";
  assert.match(blocker(p, s, true)!, /made for kids/);
});

test("Bluesky link offsets are in bytes", () => {
  const t = `🎮 ${URL_}.`;
  const { index } = linkFacets(t)[0];
  assert.equal(Buffer.from(t).subarray(index.byteStart, index.byteEnd).toString(), URL_);
});

test("autopilot runs once on its day", () => {
  const s = emptyState(); Object.assign(s.game, { name: "n", genre: "g", audience: "a", pitch: "p" });
  const mon = Date.parse("2026-12-28T09:00:00Z");
  assert.ok(scheduleDue(s, mon)); assert.ok(!scheduleDue(s, mon + 864e5));
  s.runs.unshift({ id: "r", trigger: "schedule", startedAt: new Date(mon).toISOString(), finishedAt: "x", steps: {} as never });
  assert.ok(!scheduleDue(s, mon + 36e5)); assert.ok(scheduleDue(s, mon + 7 * 864e5));
});

test("weak version tags become usable for saving", () => {
  assert.equal(strongEtag('W/"abc"'), '"abc"'); assert.equal(strongEtag('"abc"'), '"abc"'); assert.equal(strongEtag(""), undefined);
});

test("runs where every agent failed don't use up the monthly limit", () => {
  const steps = (status: string) => Object.fromEntries(["researcher", "lead", "store", "content", "community", "revenue", "reviewer"].map((a) => [a, { status: a === "reviewer" ? "done" : status, output: "" }]));
  const run = (status: string, finishedAt?: string) => ({ id: "r", trigger: "manual", startedAt: "", finishedAt, steps: steps(status) }) as never;
  assert.ok(!countsTowardLimit(run("failed", "x"))); assert.ok(countsTowardLimit(run("done", "x"))); assert.ok(countsTowardLimit(run("running")));
});
