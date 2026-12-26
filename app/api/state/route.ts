import { readState } from "../../../lib/store.ts";
import { signedIn, view } from "../../../lib/view.ts";

export const dynamic = "force-dynamic";
export async function GET() {
  if (!(await signedIn())) return Response.json({ error: "Please sign in." }, { status: 401 });
  return Response.json(view(await readState()), { headers: { "cache-control": "no-store" } });
}
