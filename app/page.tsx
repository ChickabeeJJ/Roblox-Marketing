import Link from "next/link";
import Mark from "./mark";
import Preview from "./preview";
import { AGENTS } from "../lib/types.ts";

const NAV = [["#team", "The team"], ["#how", "How it works"], ["#control", "Your control"], ["#faq", "Questions"]] as const;
const STEPS = [
  ["You describe the game", "Add the pitch, the audience and this week’s numbers from Creator Hub. The agents only use what you give them and what they find on the web."],
  ["The team plans the week", "The Researcher looks for openings, then the Marketing lead picks one goal. If players aren’t staying, it tells you to fix the game first."],
  ["Posts get written and checked", "Each account gets its own posts. The Reviewer checks every one, and fixed rules block unsafe claims, stray links and copies."],
  ["You approve, it posts", "Approved posts go out at their time. The next plan builds on what was posted and your newest numbers."],
];
const FAQ = [
  ["Can it post without me?", "Only if you let it. Automatic posting and skipping your approval are two separate switches, and both start off. TikTok posts always need your own approval."],
  ["Which platforms does it post to?", "Discord and Bluesky connect directly for free. TikTok, YouTube, Instagram and X go through a Zernio account."],
  ["Does it make the videos?", "No. It writes the hook, shot list and on-screen text. You record the gameplay and add a link to the finished video."],
  ["What does it cost to run?", "The agents use AI credit each time they run, so there is a monthly limit on runs that you set. Hosting, Zernio and ads have their own terms and prices."],
  ["Will it buy ads or use bots?", "No. It never spends money. The Money page shows what your game has earned and what you’ve set aside, and you buy any ads yourself. It doesn’t fake players, likes or followers."],
  ["Is this made by Roblox?", "No. Launchpad is an independent tool and isn’t affiliated with or endorsed by Roblox."],
];

export default function Home() {
  return <div className="site">
    <a className="skip" href="#main">Skip to content</a>
    <header className="s-head"><div className="wrap">
      <Link className="logo" href="/"><Mark />Launchpad</Link>
      <nav aria-label="Main" className="s-nav">{NAV.map(([h, t]) => <a key={h} href={h}>{t}</a>)}</nav>
      <Link className="cta" href="/team">Open dashboard</Link>
    </div></header>

    <main id="main">
      <section className="hero"><div className="wrap hero-grid">
        <div className="hero-copy rise">
          <h1>Get your Roblox game in front of players</h1>
          <p className="lede">Seven AI agents plan the week, write the posts and check them, so you can keep building the game.</p>
          <div className="btns"><Link className="cta" href="/team">Open dashboard</Link><a className="ghost" href="#how">See how it works</a></div>
        </div>
        <div className="plate rise late"><Preview /></div>
      </div></section>

      <section className="facts" aria-label="Key facts"><dl className="wrap">
        <div><dt>agents on the team</dt><dd>{AGENTS.length}</dd></div>
        <div><dt>platforms it can post to</dt><dd>6</dd></div>
        <div><dt>of those connect for free</dt><dd>2</dd></div>
        <div><dt>posts sent without approval by default</dt><dd>0</dd></div>
      </dl></section>

      <section id="team" className="band"><div className="wrap">
        <h2>One team, seven clear jobs</h2>
        <p className="sub">A scheduler sends whatever you give it. This team decides what is worth saying first, and tells you when the game needs work before it needs more posts.</p>
        <ul className="bento">{AGENTS.map((a) => <li key={a.id} className={`b-${a.id}`}><h3>{a.name}</h3><p>{a.job}.</p></li>)}</ul>
      </div></section>

      <section id="how" className="band alt"><div className="wrap split">
        <div className="stick"><h2>From your notes to a posted update</h2><p className="sub">The team runs once a week on the day you choose, or whenever you press the button.</p></div>
        <ol className="steps">{STEPS.map(([t, d]) => <li key={t}><h3>{t}</h3><p>{d}</p></li>)}</ol>
      </div></section>

      <section id="control" className="band"><div className="wrap">
        <h2>You keep the final say</h2>
        <div className="trio">
          <article><h3>Rules the AI can’t skip</h3><p>Promises of free Robux, rewards for likes and links that aren’t your game are blocked in code, not just discouraged.</p></article>
          <article><h3>No spam across accounts</h3><p>Run several accounts, each with its own purpose. The same text can’t go out twice on one platform, and every account has a daily limit.</p></article>
          <article><h3>Ads paid for by the game</h3><p>Log the Robux your game earns and choose a share for ads. You see what’s available before you spend anything.</p></article>
        </div>
      </div></section>

      <section className="band alt" aria-labelledby="proof"><div className="wrap">
        <h2 id="proof">What developers say</h2>
        <div className="trio">{["First developer quote", "Second developer quote", "Third developer quote"].map((t) => <figure key={t} className="holder"><blockquote>{t} goes here.</blockquote><figcaption>Placeholder. No reviews collected yet.</figcaption></figure>)}</div>
      </div></section>

      <section id="faq" className="band"><div className="wrap split">
        <div className="stick"><h2>Questions</h2></div>
        <div className="faq">{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
      </div></section>
    </main>

    <footer className="s-foot"><div className="wrap">
      <div className="foot-top"><h2>Ready to plan this week?</h2><Link className="cta" href="/team">Open dashboard</Link></div>
      <div className="foot-links"><Link className="logo" href="/"><Mark />Launchpad</Link><nav aria-label="Footer">{NAV.map(([h, t]) => <a key={h} href={h}>{t}</a>)}<Link href="/privacy">Privacy</Link></nav></div>
      <p>Independent tool. Not affiliated with or endorsed by Roblox Corporation.</p>
    </div></footer>
  </div>;
}
