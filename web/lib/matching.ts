import { z } from "zod";
import { db } from "./db";
import { type CalcConfig, type CancellationId, engineMatching, type MatchingResult } from "./engine-client";
import { DEFAULT_CONFIG } from "./kundali";

// Matching settings per user (spec A27-A29). Stored as JSON on User.matchingPrefs.
export const SYSTEMS = ["ASHTAKOOTA", "DASHAKOOTA"] as const;
export const MANGLIK_HOUSES = ["STANDARD", "NARROW"] as const;
export const CANCELLATION_IDS = [
  "NADI_SAME_RASI_DIFF_NAKSHATRA",
  "NADI_SAME_NAKSHATRA_DIFF_RASI",
  "NADI_SAME_NAKSHATRA_DIFF_PADA",
  "BHAKOOT_SAME_LORD",
  "BHAKOOT_FRIENDLY_LORDS",
  "MANGLIK_BOTH",
] as const satisfies readonly CancellationId[];

const prefsSchema = z.object({
  system: z.enum(SYSTEMS).catch("ASHTAKOOTA"),
  manglikHouses: z.enum(MANGLIK_HOUSES).catch("STANDARD"),
  cancellations: z.partialRecord(z.enum(CANCELLATION_IDS), z.boolean()).catch({}),
});
export type MatchingPrefs = z.infer<typeof prefsSchema>;

/** Stored JSON -> prefs; unknown or missing values fall back to defaults (all rules on). */
export const parsePrefs = (json: unknown): MatchingPrefs =>
  prefsSchema.parse(json && typeof json === "object" ? json : {});

export const ruleEnabled = (prefs: MatchingPrefs, id: CancellationId) => prefs.cancellations[id] ?? true;

/** Settings form -> prefs. Checkboxes named `cancel.<ID>` are present only when ticked. */
export function prefsFromForm(form: FormData): MatchingPrefs {
  return parsePrefs({
    system: form.get("system"),
    manglikHouses: form.get("manglikHouses"),
    cancellations: Object.fromEntries(CANCELLATION_IDS.map((id) => [id, form.get(`cancel.${id}`) === "on"])),
  });
}

export async function getPrefs(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { matchingPrefs: true } });
  return parsePrefs(user?.matchingPrefs);
}

async function latestChart(userId: string, birthRecordId: string) {
  const record = await db.birthRecord.findFirst({
    where: { id: birthRecordId, ownerUserId: userId },
    include: { charts: { orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!record || record.charts.length === 0) throw new Error("kundali not found");
  return { record, chart: record.charts[0] };
}

/** Compute through the engine with the user's settings and store a MatchResult snapshot. */
export async function runMatch(userId: string, groomId: string, brideId: string, system: (typeof SYSTEMS)[number]) {
  const [groom, bride, prefs] = await Promise.all([
    latestChart(userId, groomId),
    latestChart(userId, brideId),
    getPrefs(userId),
  ]);
  const person = ({ record }: typeof groom) => ({
    datetime_utc: record.datetimeUtc.toISOString(),
    lat: record.lat,
    lon: record.lon,
    time_known: record.timeAccuracy !== "UNKNOWN",
  });
  const result = await engineMatching({
    groom: person(groom),
    bride: person(bride),
    config: DEFAULT_CONFIG as CalcConfig,
    options: {
      system,
      manglik_houses: prefs.manglikHouses,
      cancellations: Object.fromEntries(CANCELLATION_IDS.map((id) => [id, ruleEnabled(prefs, id)])),
    },
  });
  return db.matchResult.create({
    data: {
      ownerUserId: userId,
      chartAId: groom.chart.id,
      chartBId: bride.chart.id,
      engineVersion: result.engine_version,
      resultJson: result as object,
    },
  });
}

const withNames = {
  chartA: { select: { birthRecord: { select: { id: true, name: true, timeAccuracy: true } } } },
  chartB: { select: { birthRecord: { select: { id: true, name: true, timeAccuracy: true } } } },
} as const;

export async function getMatch(userId: string, id: string) {
  const match = await db.matchResult.findFirst({ where: { id, ownerUserId: userId }, include: withNames });
  if (!match) return null;
  return {
    match,
    groom: match.chartA.birthRecord,
    bride: match.chartB.birthRecord,
    result: match.resultJson as unknown as MatchingResult,
  };
}

export const listMatches = (userId: string) =>
  db.matchResult.findMany({
    where: { ownerUserId: userId },
    include: withNames,
    orderBy: { createdAt: "desc" },
    take: 20,
  });

/** Headline for a stored result: "24.5 / 36" or "6 / 10". */
export function matchScore(r: MatchingResult) {
  if (r.ashtakoota) return { value: r.ashtakoota.adjusted_total, max: r.ashtakoota.max_total };
  return { value: r.dashakoota!.matches, max: r.dashakoota!.poruthams.length };
}
