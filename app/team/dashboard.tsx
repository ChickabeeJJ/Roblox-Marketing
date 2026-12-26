"use client";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { AGENTS, PLATFORMS, type Platform } from "../../lib/types.ts";
import type { View } from "../../lib/view.ts";
import Markdown from "./markdown";
import Mark from "../mark";

type Act = (body: Record<string, unknown>, done?: string) => Promise<boolean>;
type Post = View["posts"][number];
const LABEL: Record<Platform, string> = { discord: "Discord", bluesky: "Bluesky", tiktok: "TikTok", youtube: "YouTube", instagram: "Instagram", twitter: "X" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TABS = ["Team", "Posts", "Accounts", "Money", "Game", "Settings"] as const;
type Tab = (typeof TABS)[number];
const when = (iso: string) => new Date(iso).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const localInput = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const fields = (e: FormEvent<HTMLFormElement>) => Object.fromEntries([...new FormData(e.currentTarget)].map(([k, v]) => [k, String(v)]));

export default function Dashboard() {
  const [s, setS] = useState<View | null>(null);
  const [tab, setTab] = useState<Tab>("Team");
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/state").catch(() => null);
    if (r?.status === 401) return location.reload();
    if (r?.ok) setS(await r.json()); else setNote({ text: "Couldn't load your data. Check your connection and reload.", bad: true });
  }, []);
  useEffect(() => { load(); }, [load]);

  const latest = s?.runs[0];
  const working = Boolean(latest && !latest.finishedAt && Date.now() - Date.parse(latest.startedAt) < 15 * 6e4);
  useEffect(() => { if (!working) return; const t = setInterval(load, 6000); return () => clearInterval(t); }, [working, load]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 7000); return () => clearTimeout(t); }, [note]);

  const act: Act = async (body, done) => {
    setBusy(true);
    const r = await fetch("/api/action", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (r?.status === 401) { location.reload(); return false; }
    const data = await r?.json().catch(() => null);
    if (!r?.ok) { setNote({ text: data?.error ?? "That didn't work. Try again.", bad: true }); if (r) load(); return false; }
    setS(data); if (done) setNote({ text: done }); return true;
  };

  if (!s) return <main className="login"><p className="muted">{note?.text ?? "Loading…"}</p></main>;
  const waiting = s.posts.filter((p) => p.status === "review").length;
  return (
    <>
      <header className="top">
        <div className="brand"><a className="logo" href="/"><Mark />Launchpad</a><span className="muted">{s.game.name || "No game set up yet"}</span></div>
        <nav aria-label="Sections">{TABS.map((t) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => setTab(t)}>{t}{t === "Posts" && waiting > 0 && <span className="count">{waiting}</span>}</button>
        ))}</nav>
      </header>
      <main className="page" key={tab}>
        {tab === "Team" && <Team {...{ s, act, busy, working, go: setTab }} />}
        {tab === "Posts" && <Posts {...{ s, act, busy, go: setTab }} />}
        {tab === "Accounts" && <Accounts {...{ s, act, busy }} />}
        {tab === "Money" && <Money {...{ s, act, busy }} />}
        {tab === "Game" && <Game {...{ s, act, busy }} />}
        {tab === "Settings" && <Settings {...{ s, act, busy }} />}
      </main>
      {note && <div className={`toast ${note.bad ? "bad" : ""}`} role="status">{note.text}</div>}
    </>
  );
}

type P = { s: View; act: Act; busy: boolean };
const Head = ({ title, sub, children }: { title: string; sub: string; children?: ReactNode }) =>
  <div className="head"><div><h1>{title}</h1><p className="muted">{sub}</p></div>{children}</div>;

function Team({ s, act, busy, working, go }: P & { working: boolean; go: (t: Tab) => void }) {
  const run = s.runs[0];
  const [open, setOpen] = useState<string | null>("lead");
  return <>
    <Head title="Your team" sub={s.settings.autopilot ? `Works by itself every ${DAYS[s.settings.runDay]}. You can also start it now.` : "Autopilot is off. Start the team when you want it."}>
      <button className="primary" disabled={busy || working || !s.gameReady} onClick={() => act({ type: "run" }, "The team has started. This usually takes a few minutes.")}>{working ? "Working…" : "Run the team"}</button>
    </Head>
    {!s.gameReady && <div className="callout"><p><b>Tell the team about your game first.</b> They need its name, genre, audience and a short pitch.</p><button onClick={() => go("Game")}>Set up game</button></div>}
    {s.gameReady && !s.accounts.length && <div className="callout"><p><b>No accounts yet.</b> The team can plan, but won't write posts until you add one.</p><button onClick={() => go("Accounts")}>Add an account</button></div>}
    {run && <p className="muted small">Last run: {when(run.startedAt)}, {run.trigger === "schedule" ? "started by autopilot" : "started by you"}</p>}
    <ul className="agents">{AGENTS.map((a) => {
      const st = run?.steps[a.id]; const status = !run ? "idle" : !run.finishedAt && !working && st!.status !== "done" && st!.status !== "failed" ? "failed" : st!.status;
      const out = st?.output || (status === "failed" ? "The run stopped before this agent finished. Run the team again." : "");
      return <li key={a.id} className="card agent">
        <button className="row" aria-expanded={open === a.id && Boolean(out)} disabled={!out} onClick={() => setOpen(open === a.id ? null : a.id)}>
          <span><b>{a.name}</b><span className="muted">{a.job}</span></span>
          <span className={`tag ${status}`}>{{ idle: "Ready", waiting: "Waiting", running: "Working", done: "Done", failed: "Failed" }[status]}</span>
        </button>
        {open === a.id && out && <div className="out"><Markdown text={out} /></div>}
      </li>;
    })}</ul>
  </>;
}

function Posts({ s, act, busy, go }: P & { go: (t: Tab) => void }) {
  const [filter, setFilter] = useState<"review" | "approved" | "history">("review");
  const [adding, setAdding] = useState(false);
  const groups = {
    review: s.posts.filter((p) => p.status === "review"),
    approved: s.posts.filter((p) => ["approved", "publishing"].includes(p.status)).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)),
    history: s.posts.filter((p) => ["posted", "failed", "rejected"].includes(p.status)),
  };
  return <>
    <Head title="Posts" sub={s.settings.posting ? "Approved posts go out automatically, up to 45 minutes after their time." : "Automatic posting is off. Approved posts wait until you switch it on in Settings."}>
      <button disabled={!s.accounts.length} onClick={() => setAdding(!adding)}>{adding ? "Close" : "Write a post"}</button>
    </Head>
    {adding && <form className="card form" onSubmit={async (e) => { e.preventDefault(); const f = fields(e); if (await act({ type: "post.add", ...f, scheduledFor: new Date(f.scheduledFor).toISOString() }, "Post saved.")) { setAdding(false); setFilter("review"); } }}>
      <label>Account<select name="accountId">{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} ({LABEL[a.platform]})</option>)}</select></label>
      <label>Text<textarea name="caption" rows={4} required /></label>
      <label>Video or image link <span className="muted">(optional)</span><input name="mediaUrl" type="url" placeholder="https://" /></label>
      <label>When<input name="scheduledFor" type="datetime-local" required defaultValue={localInput(new Date(Date.now() + 36e5).toISOString())} /></label>
      <button className="primary" disabled={busy}>Save post</button>
    </form>}
    <div className="seg" role="group" aria-label="Filter posts">{([["review", "To review"], ["approved", "Scheduled"], ["history", "History"]] as const).map(([k, l]) =>
      <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}>{l} ({groups[k].length})</button>)}</div>
    {!groups[filter].length && <div className="empty"><p>{{ review: "Nothing to review. New posts appear here after the team runs.", approved: "Nothing scheduled. Approve a post to add it here.", history: "Nothing has been posted yet." }[filter]}</p>{!s.accounts.length && <button onClick={() => go("Accounts")}>Add an account</button>}</div>}
    <div className="stack">{groups[filter].map((p) => <PostCard key={p.id + p.status} {...{ p, s, act, busy }} />)}</div>
  </>;
}

function PostCard({ p, s, act, busy }: P & { p: Post }) {
  const [edit, setEdit] = useState(false);
  const a = s.accounts.find((x) => x.id === p.accountId);
  if (edit) return <form className="card form" onSubmit={async (e) => { e.preventDefault(); const f = fields(e); if (await act({ type: "post.save", id: p.id, ...f, scheduledFor: new Date(f.scheduledFor).toISOString() }, "Saved. Approve it when you're ready.")) setEdit(false); }}>
    <label>Text<textarea name="caption" rows={5} defaultValue={p.caption} /></label>
    <label>Video or image link<input name="mediaUrl" type="url" placeholder="https://" defaultValue={p.mediaUrl} /></label>
    <label>When<input name="scheduledFor" type="datetime-local" required defaultValue={localInput(p.scheduledFor)} /></label>
    <div className="btns"><button className="primary" disabled={busy}>Save</button><button type="button" onClick={() => setEdit(false)}>Cancel</button></div>
  </form>;
  const open = p.status === "review" || p.status === "approved";
  return <article className="card post">
    <div className="meta"><b>{a ? `${a.name} · ${LABEL[a.platform]}` : "Removed account"}</b><span className="muted">{when(p.postedAt ?? p.scheduledFor)}</span>
      {!open && <span className={`tag ${p.status}`}>{{ publishing: "Sending", posted: "Posted", failed: "Failed", rejected: "Rejected" }[p.status as "posted"]}</span>}</div>
    <p className="caption">{p.caption}</p>
    {p.script && <details><summary>Video script</summary><Markdown text={p.script} /></details>}
    {p.mediaUrl && <p className="small"><a href={p.mediaUrl} target="_blank" rel="noopener noreferrer">Attached media</a></p>}
    {p.status === "review" && <p className={`small ${p.check.pass ? "ok" : "warn"}`}>{p.check.pass ? "Passed: " : "Needs attention: "}{p.check.notes}</p>}
    {open && p.blocker && <p className="small warn">{p.blocker}</p>}
    {p.result && <p className="small muted">{p.result} {p.url && <a href={p.url} target="_blank" rel="noopener noreferrer">View</a>}</p>}
    <div className="btns">
      {p.status === "review" && <button className="primary" disabled={busy} onClick={() => act({ type: "post.status", id: p.id, status: "approved" }, "Approved.")}>Approve</button>}
      {p.status === "approved" && <button className="primary" disabled={busy || Boolean(p.blocker)} onClick={() => confirm(`Post this to ${a?.name} now?`) && act({ type: "post.now", id: p.id }, "Posted.")}>Post now</button>}
      {(open || p.status === "failed" || p.status === "rejected") && <button disabled={busy} onClick={() => setEdit(true)}>{open ? "Edit" : "Edit and reuse"}</button>}
      {p.status === "approved" && <button disabled={busy} onClick={() => act({ type: "post.status", id: p.id, status: "review" })}>Unapprove</button>}
      {p.status === "review" && <button disabled={busy} onClick={() => act({ type: "post.status", id: p.id, status: "rejected" })}>Reject</button>}
      <button onClick={(e) => { const b = e.currentTarget; navigator.clipboard.writeText(p.caption).then(() => { b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1500); }); }}>Copy</button>
    </div>
  </article>;
}

function Accounts({ s, act, busy }: P) {
  const [platform, setPlatform] = useState<Platform>("discord");
  const free = platform === "discord" || platform === "bluesky";
  return <>
    <Head title="Accounts" sub="Add as many as you run. Each one gets its own posts, never copies." />
    <div className="stack">{s.accounts.map((a) => <div key={a.id} className="card line">
      <div><b>{a.name}</b><p className="muted small">{LABEL[a.platform]}{a.role && `: ${a.role}`}{a.provider === "zernio" && !s.zernioReady && " (waiting for Zernio)"}</p></div>
      <div className="btns"><button disabled={busy} onClick={() => act({ type: "account.toggle", id: a.id })}>{a.enabled ? "Pause" : "Resume"}</button>
        <button disabled={busy} onClick={() => confirm(`Remove ${a.name}? Its waiting posts won't be sent.`) && act({ type: "account.remove", id: a.id }, "Account removed.")}>Remove</button></div>
    </div>)}</div>
    <form className="card form" onSubmit={async (e) => { e.preventDefault(); const el = e.currentTarget; const f = fields(e); if (await act({ type: "account.add", ref: "", secret: "", ...f }, "Account added.")) el.reset(); }}>
      <h2>Add an account</h2>
      <label>Platform<select name="platform" value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>{PLATFORMS.map((p) => <option key={p} value={p}>{LABEL[p]}{p === "discord" || p === "bluesky" ? " (free, works now)" : " (needs Zernio)"}</option>)}</select></label>
      <label>Name<input name="name" required maxLength={60} placeholder="Main announcements" /></label>
      <label>What is this account for?<input name="role" maxLength={200} placeholder="Behind the scenes from the developer" /></label>
      {platform === "discord" && <label>Webhook link<input name="secret" type="password" autoComplete="off" required /><span className="muted small">In Discord: channel settings, Integrations, Webhooks, New Webhook, Copy URL.</span></label>}
      {platform === "bluesky" && <><label>Handle<input name="ref" required placeholder="mygame.bsky.social" /></label><label>App password<input name="secret" type="password" autoComplete="off" required /><span className="muted small">In Bluesky: Settings, Privacy and security, App passwords. Don't use your main password.</span></label></>}
      {!free && <label>Zernio account ID<input name="ref" required /><span className="muted small">{s.zernioReady ? "Copy it from your Zernio dashboard." : "Posts will wait here until your new Zernio account is connected."}</span></label>}
      <button className="primary" disabled={busy}>Add account</button>
    </form>
  </>;
}

function Money({ s, act, busy }: P) {
  const sum = (k: string) => s.ledger.filter((l) => l.kind === k).reduce((n, l) => n + l.robux, 0);
  const earned = sum("earned"), spent = sum("ads"), left = Math.floor(earned * s.settings.reinvestPercent / 100) - spent;
  const ideas = s.runs.find((r) => r.steps.revenue.status === "done")?.steps.revenue.output;
  return <>
    <Head title="Money" sub="Log what the game earns. A share is set aside for ads. This site never spends anything." />
    <dl className="stats">
      <div><dt>Earned</dt><dd>{earned.toLocaleString()} <small>Robux</small></dd></div>
      <div><dt>Spent on ads</dt><dd>{spent.toLocaleString()} <small>Robux</small></dd></div>
      <div className="hero"><dt>Available for ads</dt><dd>{left.toLocaleString()} <small>Robux</small></dd></div>
    </dl>
    <form className="card form inline" onSubmit={async (e) => { e.preventDefault(); const el = e.currentTarget; const f = fields(e); if (await act({ type: "ledger.add", kind: f.kind, robux: Number(f.robux), note: f.note }, "Logged.")) el.reset(); }}>
      <label>Type<select name="kind"><option value="earned">Earned by the game</option><option value="ads">Spent on ads</option></select></label>
      <label>Robux<input name="robux" type="number" min={1} required /></label>
      <label>Note<input name="note" maxLength={200} placeholder="Game passes, first week" /></label>
      <button className="primary" disabled={busy}>Log it</button>
    </form>
    {s.ledger.length > 0 && <ul className="card ledger">{s.ledger.map((l) => <li key={l.id}><span>{l.date}</span><span>{l.note || (l.kind === "earned" ? "Earned" : "Ads")}</span><b>{l.kind === "ads" ? "−" : "+"}{l.robux.toLocaleString()}</b><button disabled={busy} aria-label={`Remove entry: ${l.note || l.kind} ${l.robux}`} onClick={() => act({ type: "ledger.remove", id: l.id })}>Remove</button></li>)}</ul>}
    <section className="card pad"><h2>Ways to earn</h2>{ideas ? <Markdown text={ideas} /> : <p className="muted">The Revenue agent's ideas appear here after the team runs.</p>}</section>
  </>;
}

function Game({ s, act, busy }: P) {
  const g = s.game;
  return <>
    <Head title="Your game" sub="The agents only use what you write here, so be exact." />
    <form className="card form" onSubmit={(e) => { e.preventDefault(); act({ type: "game", game: fields(e) }, "Saved."); }}>
      <label>Name<input name="name" required defaultValue={g.name} /></label>
      <label>Roblox link<input name="url" type="url" defaultValue={g.url} placeholder="https://www.roblox.com/games/…" /></label>
      <label>Genre<input name="genre" required defaultValue={g.genre} placeholder="Obby, tycoon, horror…" /></label>
      <label>Audience<input name="audience" required defaultValue={g.audience} placeholder="Ages 13 to 17 who like co-op games" /></label>
      <label>Pitch<textarea name="pitch" rows={4} required defaultValue={g.pitch} placeholder="What do players do, and what makes it fun?" /></label>
      <label>This week's stats<textarea name="stats" rows={5} defaultValue={g.stats} placeholder="From Creator Hub: visits, play-through rate, average playtime, day 1 and day 7 retention, traffic sources" /></label>
      <label>Notes<textarea name="notes" rows={4} defaultValue={g.notes} placeholder="New updates, existing game passes, things to avoid" /></label>
      <button className="primary" disabled={busy}>Save game</button>
    </form>
  </>;
}

function Settings({ s, act, busy }: P) {
  const v = s.settings;
  const set = (patch: Partial<View["settings"]>) => act({ type: "settings", settings: patch }, "Saved.");
  const Toggle = ({ k, title, sub, ask }: { k: "autopilot" | "posting" | "autoApprove"; title: string; sub: string; ask?: string }) =>
    <label className="toggle"><input type="checkbox" role="switch" checked={v[k]} disabled={busy} onChange={(e) => { if (e.target.checked && ask && !confirm(ask)) return; set({ [k]: e.target.checked }); }} /><span><b>{title}</b><span className="muted small">{sub}</span></span></label>;
  return <>
    <Head title="Settings" sub="Decide how much happens without you." />
    <section className="card form">
      <Toggle k="autopilot" title="Autopilot" sub="The team runs once a week by itself." />
      <Toggle k="posting" title="Automatic posting" sub="Approved posts go out at their scheduled time." ask="Start sending approved posts automatically?" />
      <Toggle k="autoApprove" title="Skip my approval" sub="Posts that pass the Reviewer are approved for you. TikTok still needs you." ask="New posts will be able to go out without you reading them. Turn this on?" />
    </section>
    <section className="card form">
      <label>Run day<select value={v.runDay} disabled={busy} onChange={(e) => set({ runDay: Number(e.target.value) })}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</select></label>
      <label>Most team runs per month<select value={v.runsPerMonth} disabled={busy} onChange={(e) => set({ runsPerMonth: Number(e.target.value) })}>{[4, 5, 6, 8, 10, 15].map((n) => <option key={n}>{n}</option>)}</select><span className="muted small">Each run uses AI credit.</span></label>
      <label>Most posts per account per day<select value={v.postsPerDay} disabled={busy} onChange={(e) => set({ postsPerDay: Number(e.target.value) })}>{[1, 2, 3].map((n) => <option key={n}>{n}</option>)}</select></label>
      <label>Share of earnings set aside for ads<select value={v.reinvestPercent} disabled={busy} onChange={(e) => set({ reinvestPercent: Number(e.target.value) })}>{[0, 10, 25, 50, 75, 100].map((n) => <option key={n} value={n}>{n}%</option>)}</select></label>
      <label>Are your YouTube videos made for kids?<select value={v.madeForKids} disabled={busy} onChange={(e) => set({ madeForKids: e.target.value as "" })}><option value="">Not answered</option><option value="yes">Yes, made for kids</option><option value="no">No</option></select><span className="muted small">YouTube legally requires a true answer. YouTube posts wait until you choose.</span></label>
    </section>
    <button disabled={busy} onClick={() => confirm("Delete your game details, accounts, posts, runs and money log from this site? This can't be undone.") && act({ type: "reset" }, "Everything was cleared.")}>Clear everything</button>
    <button onClick={async () => { await fetch("/api/login", { method: "DELETE" }); location.reload(); }}>Sign out</button>
  </>;
}
