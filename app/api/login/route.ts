import { cookies } from "next/headers";
import { checkPassword, COOKIE, newSession, SESSION_DAYS } from "../../../lib/auth.ts";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({}));
  if (!checkPassword(password)) {
    await new Promise((r) => setTimeout(r, 800));
    return Response.json({ error: "That password isn't right." }, { status: 401 });
  }
  (await cookies()).set(COOKIE, newSession(), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_DAYS * 86400 });
  return Response.json({ ok: true });
}
export async function DELETE() {
  (await cookies()).delete(COOKIE);
  return Response.json({ ok: true });
}
