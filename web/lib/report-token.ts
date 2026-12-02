import { createHmac, timingSafeEqual } from "node:crypto";

// Short-lived signed access to one chart's print page (spec A31). Lets headless Chromium, or
// a future queue worker, render the report without the user's session cookie.
const TTL_SECONDS = 120;

function mac(payload: string) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is not set");
  return createHmac("sha256", `${secret}:report-token`).update(payload).digest("base64url");
}

export function signReportToken(chartId: string, userId: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + TTL_SECONDS;
  return `${userId}.${exp}.${mac(`${chartId}.${userId}.${exp}`)}`;
}

/** The user the token was issued for, or null if invalid, expired or for another chart. */
export function verifyReportToken(token: string, chartId: string, now = Date.now()): string | null {
  const [userId, exp, sig] = token.split(".");
  if (!userId || !exp || !sig || Number(exp) < Math.floor(now / 1000)) return null;
  const expected = Buffer.from(mac(`${chartId}.${userId}.${exp}`));
  const given = Buffer.from(sig);
  return given.length === expected.length && timingSafeEqual(given, expected) ? userId : null;
}
