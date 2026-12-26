import Link from "next/link";
import Mark from "../mark";
export const metadata = { title: "Privacy" };
export default function Privacy() {
  return <div className="site"><header className="s-head"><div className="wrap"><Link className="logo" href="/"><Mark />Launchpad</Link><Link className="cta" href="/team">Open dashboard</Link></div></header>
    <main className="wrap legal">
      <h1>Privacy</h1>
      <p>This page describes what the site does with data. It is a plain description, not legal advice.</p>
      <h2>If you only visit</h2><p>The site sets no advertising or analytics cookies and has no sign-up form. The hosting provider, Vercel, processes technical data such as IP addresses to deliver pages.</p>
      <h2>If you sign in</h2><p>One cookie keeps you signed in for up to 30 days. Game details, posts, account connections and the money log are kept in private storage at Vercel until they are cleared in Settings.</p>
      <h2>What is shared</h2><p>Game details, stats and drafts are sent to an AI service to do the agents’ work, and the Researcher runs web searches. Approved posts go to the platform they were written for, directly or through Zernio. Account passwords and webhook links are never sent to the AI.</p>
    </main></div>;
}
