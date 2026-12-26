import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const COOKIE = "rm_session";
export const SESSION_DAYS = 30;
const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());
const sign = (v: string) => {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  // Including the password signs everyone out when it changes.
  return createHmac("sha256", secret + (process.env.ADMIN_PASSWORD ?? "")).update(v).digest("hex");
};

export const checkPassword = (p: unknown) =>
  typeof p === "string" && Boolean(process.env.ADMIN_PASSWORD) && same(p, process.env.ADMIN_PASSWORD!);

export function newSession(now = Date.now()) {
  const exp = String(now + SESSION_DAYS * 864e5);
  return `${exp}.${sign(exp)}`;
}
export function validSession(token: string | undefined, now = Date.now()) {
  if (!token || !process.env.ADMIN_PASSWORD) return false;
  const [exp, sig] = token.split(".");
  return Boolean(exp && sig) && same(sig, sign(exp)) && Number(exp) > now;
}
export const validCron = (header: string | null) =>
  Boolean(process.env.CRON_SECRET) && same(header ?? "", `Bearer ${process.env.CRON_SECRET}`);
