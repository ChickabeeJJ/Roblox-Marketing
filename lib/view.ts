import { cookies } from "next/headers";
import { COOKIE, validSession } from "./auth.ts";
import { zernioReady } from "./publish.ts";
import { blocker } from "./rules.ts";
import { gameReady, type State } from "./types.ts";

export const signedIn = async () => validSession((await cookies()).get(COOKIE)?.value);

/** What the browser may see: everything except account secrets. */
export function view(s: State) {
  const z = zernioReady();
  return {
    ...s,
    accounts: s.accounts.map(({ secret, ...a }) => ({ ...a, hasSecret: Boolean(secret) })),
    posts: s.posts.map((p) => ({ ...p, blocker: ["review", "approved"].includes(p.status) ? blocker({ ...p, approvedBy: p.approvedBy || "human" }, s, z) : null })),
    zernioReady: z, gameReady: gameReady(s),
  };
}
export type View = ReturnType<typeof view>;
