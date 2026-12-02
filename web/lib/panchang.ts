import { cacheLife } from "next/cache";
import { type CalcConfig, EngineError, enginePanchang, type PanchangResult } from "./engine-client";
import { DEFAULT_CONFIG } from "./kundali";
import { localToUtc } from "./tz";

// Fallback place when the user has none saved: New Delhi (GeoNames 1261481).
export const DEFAULT_PLACE_ID = 1261481;

/** Panchang for a place and local date, or "noSunrise" (polar day/night). Deterministic, so
 * cached across requests. Errors lose their class crossing the cache boundary, so the engine's
 * 422 comes back as a value; other failures throw and are not cached. */
export async function panchangFor(
  lat: number,
  lon: number,
  tzId: string,
  date: string,
): Promise<PanchangResult | "noSunrise"> {
  "use cache";
  cacheLife("days");
  // Offset at local noon; it only fixes local midnight, where the sunrise search starts.
  const { offsetSeconds } = localToUtc(date, "12:00:00", tzId);
  try {
    return await enginePanchang({
      date,
      utc_offset_seconds: offsetSeconds,
      lat,
      lon,
      config: DEFAULT_CONFIG as CalcConfig,
    });
  } catch (e) {
    if (e instanceof EngineError && e.status === 422) return "noSunrise";
    throw e;
  }
}

/** Tithi 1..30 -> paksha and name key (1..14, PURNIMA, AMAVASYA). */
export function tithiKey(n: number): { paksha: "SHUKLA" | "KRISHNA"; name: string } {
  const paksha = n <= 15 ? "SHUKLA" : "KRISHNA";
  const name = n === 15 ? "PURNIMA" : n === 30 ? "AMAVASYA" : String(((n - 1) % 15) + 1);
  return { paksha, name };
}

/** Local date (YYYY-MM-DD) of an instant in a time zone. */
export const localDate = (iso: string, tzId: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tzId, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(iso),
  );

export const isIsoDate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && s >= "1200-01-02" && s <= "2399-12-30";
