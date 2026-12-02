// Local wall time + IANA zone -> UTC, using the runtime's tz database (ICU: full history,
// second precision, e.g. Madras time +05:21:10). Runs on server and in the browser.

export type TzStatus = "ok" | "ambiguous" | "nonexistent";
export type TzResolution = { utc: Date; offsetSeconds: number; status: TzStatus };

const DAY_MS = 86_400_000;

/** UTC offset in seconds of `zone` at the instant `ms`. */
export function offsetAt(zone: string, ms: number): number {
  const name = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" })
    .formatToParts(ms)
    .find((p) => p.type === "timeZoneName")!.value; // "GMT", "GMT+05:30", "GMT+05:21:10"
  const m = /^GMT(?:([+-])(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(name);
  if (!m) throw new Error(`unexpected offset format ${name}`);
  if (!m[1]) return 0;
  const s = Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4] ?? 0);
  return m[1] === "-" ? -s : s;
}

/** Wall-clock reading as if it were UTC, in ms. `date` YYYY-MM-DD, `time` HH:MM[:SS]. */
function wallMs(date: string, time: string): number {
  const [y, mo, d] = date.split("-").map(Number);
  const [h, mi, s = 0] = time.split(":").map(Number);
  const t = new Date(Date.UTC(2000, mo - 1, d, h, mi, s));
  t.setUTCFullYear(y); // Date.UTC would map years 0-99 to 1900-1999
  return t.getTime();
}

export function localToUtc(date: string, time: string, zone: string): TzResolution {
  const local = wallMs(date, time);

  // Transitions are far more than a day apart, so the offsets a day either side are the only candidates.
  const candidates = [...new Set([offsetAt(zone, local - DAY_MS), offsetAt(zone, local + DAY_MS)])];
  const valid = candidates.filter((o) => offsetAt(zone, local - o * 1000) === o);
  if (valid.length === 0) {
    // Clock skipped this time (DST start): interpret with the offset in force before the gap.
    const before = offsetAt(zone, local - DAY_MS);
    return { utc: new Date(local - before * 1000), offsetSeconds: before, status: "nonexistent" };
  }
  // Two valid offsets = the time occurred twice (DST end): take the first occurrence.
  const offset = Math.max(...valid);
  return { utc: new Date(local - offset * 1000), offsetSeconds: offset, status: valid.length > 1 ? "ambiguous" : "ok" };
}

/** Apply a manual offset (seconds east of UTC) to a local wall time. */
export function localToUtcWithOffset(date: string, time: string, offsetSeconds: number): Date {
  return new Date(wallMs(date, time) - offsetSeconds * 1000);
}

export function formatOffset(seconds: number): string {
  const sign = seconds < 0 ? "-" : "+";
  const a = Math.abs(seconds);
  const hh = String(Math.floor(a / 3600)).padStart(2, "0");
  const mm = String(Math.floor((a % 3600) / 60)).padStart(2, "0");
  const ss = a % 60;
  return `${sign}${hh}:${mm}${ss ? ":" + String(ss).padStart(2, "0") : ""}`;
}

/** Parse "+05:30" / "-04:00" / "+05:21:10" to seconds; null if malformed. */
export function parseOffset(text: string): number | null {
  const m = /^([+-])(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text.trim());
  if (!m || Number(m[2]) > 14 || Number(m[3]) > 59 || Number(m[4] ?? 0) > 59) return null;
  const s = Number(m[2]) * 3600 + Number(m[3]) * 60 + Number(m[4] ?? 0);
  return m[1] === "-" ? -s : s;
}

/** tzdb treats all of India as one zone; Bombay/Calcutta local times (to ~1955) are missing. */
export const needsHistoricIndiaWarning = (country: string, date: string) =>
  country === "IN" && Number(date.slice(0, 4)) < 1956;
