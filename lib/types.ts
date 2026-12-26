export const PLATFORMS = ["discord", "bluesky", "tiktok", "youtube", "instagram", "twitter"] as const;
export type Platform = (typeof PLATFORMS)[number];
/** discord and bluesky are posted to directly and for free; everything else goes through Zernio. */
export type Provider = "discord" | "bluesky" | "zernio";

export type Account = {
  id: string; name: string; platform: Platform; provider: Provider;
  /** What makes this account different, so agents never write the same post twice. */
  role: string;
  /** Bluesky handle or Zernio account ID. Empty for Discord. */
  ref: string;
  /** Discord webhook URL or Bluesky app password. Never sent to the browser. */
  secret: string;
  enabled: boolean;
};

export type PostStatus = "review" | "approved" | "publishing" | "posted" | "failed" | "rejected";
export type Post = {
  id: string; accountId: string; caption: string; script: string; mediaUrl: string;
  scheduledFor: string; status: PostStatus; approvedBy: "" | "human" | "auto";
  check: { pass: boolean; notes: string };
  createdAt: string; claimedAt?: string; postedAt?: string; result?: string; url?: string;
};

export type AgentId = "researcher" | "lead" | "store" | "content" | "community" | "revenue" | "reviewer";
export type Step = { status: "waiting" | "running" | "done" | "failed"; output: string };
export type Run = {
  id: string; trigger: "manual" | "schedule"; startedAt: string; finishedAt?: string;
  steps: Record<AgentId, Step>;
};

export type LedgerEntry = { id: string; date: string; kind: "earned" | "ads"; robux: number; note: string };

export type State = {
  game: { name: string; url: string; genre: string; audience: string; pitch: string; stats: string; notes: string };
  settings: {
    autopilot: boolean; runDay: number; autoApprove: boolean; posting: boolean;
    postsPerDay: number; madeForKids: "" | "yes" | "no"; reinvestPercent: number; runsPerMonth: number;
  };
  accounts: Account[]; posts: Post[]; runs: Run[]; ledger: LedgerEntry[];
};

export const AGENTS: { id: AgentId; name: string; job: string }[] = [
  { id: "researcher", name: "Researcher", job: "Finds trends and similar games on the web" },
  { id: "lead", name: "Marketing lead", job: "Reads your stats and picks one goal for the week" },
  { id: "store", name: "Store page", job: "Improves the title, description, icon and thumbnails" },
  { id: "content", name: "Content creator", job: "Writes posts and short video scripts for each account" },
  { id: "community", name: "Community", job: "Plans events, updates and small-creator outreach" },
  { id: "revenue", name: "Revenue", job: "Suggests fair ways to earn Robux to fund ads" },
  { id: "reviewer", name: "Reviewer", job: "Checks every post for facts, rules and child safety" },
];

export const emptyState = (): State => ({
  game: { name: "", url: "", genre: "", audience: "", pitch: "", stats: "", notes: "" },
  settings: { autopilot: true, runDay: 1, autoApprove: false, posting: false, postsPerDay: 1, madeForKids: "", reinvestPercent: 50, runsPerMonth: 6 },
  accounts: [], posts: [], runs: [], ledger: [],
});

export const gameReady = (s: State) => Boolean(s.game.name && s.game.genre && s.game.audience && s.game.pitch);
