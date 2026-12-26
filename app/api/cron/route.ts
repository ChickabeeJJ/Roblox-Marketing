import { validCron } from "../../../lib/auth.ts";
import { claimRun, runTeam, scheduleDue } from "../../../lib/agents.ts";
import { publishDue } from "../../../lib/publish.ts";
import { readState } from "../../../lib/store.ts";

export const maxDuration = 300;
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!validCron(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const { sent } = await publishDue();
  let ran = false;
  if (scheduleDue(await readState())) {
    const { runId } = await claimRun("schedule");
    if (runId) { await runTeam(runId); ran = true; }
  }
  console.log("tick", { sent, ran });
  return Response.json({ sent, ran });
}
