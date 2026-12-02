import { z } from "zod";
import { db } from "./db";
import { type CalcConfig, type ChartResult, type DashaResult, engineChart, engineDasha } from "./engine-client";
import type { OffsetSource, TimeAccuracy } from "./generated/prisma/client";
import { localToUtc, localToUtcWithOffset, parseOffset, type TzStatus } from "./tz";

export type MoonAt = { sign: number; nakshatra: number };
export type KundaliResult = {
  chart: ChartResult;
  dasha: DashaResult;
  tzStatus: TzStatus;
  // UNKNOWN birth time: Moon at the first and last second of the local birth date
  moonRange?: { start: MoonAt; end: MoonAt };
};

export const DEFAULT_CONFIG: Partial<CalcConfig> = { preset: "PARASHARI" };
export const NOON = "12:00:00";

export const kundaliInput = z
  .object({
    name: z.string().trim().min(1).max(100),
    date: z.iso.date(),
    time: z
      .string()
      .regex(/^\d{2}:\d{2}(:\d{2})?$/)
      .optional()
      .or(z.literal("")),
    timeAccuracy: z.enum(["EXACT", "APPROX", "UNKNOWN"]),
    geonameId: z.coerce.number().int().positive(),
    offset: z.string().optional(), // manual UTC offset "+05:30"; empty = use tzdb
    supersedesId: z.string().optional().or(z.literal("")),
  })
  .refine((v) => v.timeAccuracy === "UNKNOWN" || !!v.time, { path: ["time"], message: "time required" })
  .refine((v) => !v.offset || parseOffset(v.offset) !== null, { path: ["offset"], message: "bad offset" })
  .refine((v) => v.date >= "1200-01-01" && v.date <= "2399-12-31", { path: ["date"], message: "out of range" });

export type KundaliInput = z.infer<typeof kundaliInput>;

function resolveUtc(date: string, time: string, tzId: string, manual: number | null) {
  if (manual !== null)
    return { utc: localToUtcWithOffset(date, time, manual), offsetSeconds: manual, status: "ok" as TzStatus };
  return localToUtc(date, time, tzId);
}

type BirthCalc = {
  date: string; // local YYYY-MM-DD
  tzId: string;
  manualOffset: number | null;
  lat: number;
  lon: number;
  unknownTime: boolean;
};

/** Engine chart + dasha for an instant; for unknown birth time also the Moon at both ends of
 *  the local birth date (spec A24). */
async function compute(b: BirthCalc, utc: Date, tzStatus: TzStatus, config: Partial<CalcConfig>) {
  const req = {
    datetime_utc: utc.toISOString(),
    lat: b.lat,
    lon: b.lon,
    config: config as CalcConfig,
    time_known: !b.unknownTime,
  };
  const [chart, dasha] = await Promise.all([engineChart(req), engineDasha(req)]);
  const result: KundaliResult = { chart, dasha, tzStatus };
  if (b.unknownTime) {
    const moonAt = async (t: string): Promise<MoonAt> => {
      const { utc: u } = resolveUtc(b.date, t, b.tzId, b.manualOffset);
      const c = await engineChart({ ...req, datetime_utc: u.toISOString() });
      const moon = c.grahas.find((g) => g.name === "MOON")!;
      return { sign: moon.sign, nakshatra: moon.nakshatra };
    };
    const [start, end] = await Promise.all([moonAt("00:00:00"), moonAt("23:59:59")]);
    result.moonRange = { start, end };
  }
  return result;
}

const chartRow = (result: KundaliResult) => ({
  preset: result.chart.config.preset!,
  ayanamsha: result.chart.config.ayanamsha!,
  houseSystem: result.chart.config.house_system!,
  nodeType: result.chart.config.node_type!,
  config: result.chart.config,
  engineVersion: result.chart.engine_version,
  ephemerisVersion: result.chart.ephemeris_version,
  resultJson: result as object,
});

/** Validate, compute through the engine, and store a new BirthRecord (+ Chart snapshot).
 *  `clientId`: a Pandit's client record (spec §5); edits keep the original record's client. */
export async function createKundali(userId: string, input: KundaliInput, clientId?: string) {
  const place = await db.place.findUnique({ where: { geonameId: input.geonameId } });
  if (!place) throw new Error("place not found");

  let previous = null;
  if (input.supersedesId) {
    previous = await db.birthRecord.findFirst({
      where: { id: input.supersedesId, ownerUserId: userId, supersededBy: null },
    });
    if (!previous) throw new Error("cannot edit this kundali");
  }
  if (!previous && clientId && !(await db.client.findFirst({ where: { id: clientId, panditId: userId } })))
    throw new Error("client not found");

  const time = input.timeAccuracy === "UNKNOWN" ? NOON : input.time!.padEnd(8, ":00").slice(0, 8);
  const manual = input.offset ? parseOffset(input.offset) : null;
  const { utc, offsetSeconds, status } = resolveUtc(input.date, time, place.tzId, manual);
  const calc: BirthCalc = {
    date: input.date,
    tzId: place.tzId,
    manualOffset: manual,
    lat: place.lat,
    lon: place.lon,
    unknownTime: input.timeAccuracy === "UNKNOWN",
  };
  const result = await compute(calc, utc, status, DEFAULT_CONFIG);

  return db.birthRecord.create({
    data: {
      ownerUserId: userId,
      clientId: previous ? previous.clientId : (clientId ?? null),
      name: input.name,
      birthDateLocal: new Date(`${input.date}T00:00:00Z`),
      birthTimeLocal: new Date(`1970-01-01T${time}Z`),
      timeAccuracy: input.timeAccuracy as TimeAccuracy,
      placeName: [place.name, place.admin1, place.country].filter(Boolean).join(", "),
      geonameId: place.geonameId,
      lat: place.lat,
      lon: place.lon,
      tzId: place.tzId,
      utcOffsetSeconds: offsetSeconds,
      offsetSource: (manual !== null ? "MANUAL" : "TZDB") as OffsetSource,
      datetimeUtc: utc,
      version: previous ? previous.version + 1 : 1,
      supersedesId: previous?.id,
      charts: { create: chartRow(result) },
    },
    include: { charts: { select: { id: true } } },
  });
}

// jsonb does not keep key order, so compare configs key by key.
const sameConfig = (a: unknown, b: unknown) => {
  const canon = (o: unknown) =>
    JSON.stringify(Object.entries((o ?? {}) as Record<string, unknown>).sort(([x], [y]) => x.localeCompare(y)));
  return canon(a) === canon(b);
};

/** Chart snapshot of an existing record with another config (config switcher). Charts are
 *  never overwritten: an identical existing snapshot is reused, otherwise a new one is stored. */
export async function createSnapshot(userId: string, birthRecordId: string, config: Partial<CalcConfig>) {
  const record = await db.birthRecord.findFirst({
    where: { id: birthRecordId, ownerUserId: userId },
    include: { charts: { select: { id: true, config: true } } },
  });
  if (!record) throw new Error("kundali not found");
  const calc: BirthCalc = {
    date: dateOnly(record.birthDateLocal),
    tzId: record.tzId,
    manualOffset: record.offsetSource === "MANUAL" ? record.utcOffsetSeconds : null,
    lat: record.lat,
    lon: record.lon,
    unknownTime: record.timeAccuracy === "UNKNOWN",
  };
  const previous = (await db.chart.findFirst({ where: { birthRecordId }, orderBy: { createdAt: "asc" } }))
    ?.resultJson as unknown as KundaliResult | undefined;
  const result = await compute(calc, record.datetimeUtc, previous?.tzStatus ?? "ok", config);
  const same = record.charts.find((c) => sameConfig(c.config, result.chart.config));
  if (same) return same.id;
  return (await db.chart.create({ data: { birthRecordId: record.id, ...chartRow(result) }, select: { id: true } })).id;
}

/** A user's own record with its newest chart, or null. */
export async function getKundali(userId: string, id: string) {
  const record = await db.birthRecord.findFirst({
    where: { id, ownerUserId: userId },
    include: {
      charts: { orderBy: { createdAt: "desc" }, take: 1 },
      supersededBy: { select: { id: true } },
      place: true,
    },
  });
  if (!record || record.charts.length === 0) return null;
  return { record, chart: record.charts[0], result: record.charts[0].resultJson as unknown as KundaliResult };
}

export const listKundalis = (userId: string) =>
  db.birthRecord.findMany({
    where: { ownerUserId: userId, clientId: null, supersededBy: null },
    orderBy: { createdAt: "desc" },
  });

/** All versions in the record's lineage, newest first. */
export async function kundaliHistory(userId: string, id: string) {
  // ponytail: loads the user's records to walk the chain in memory; fine for personal use,
  // switch to a recursive CTE if Pandits accumulate thousands of records.
  const all = await db.birthRecord.findMany({ where: { ownerUserId: userId } });
  const byId = new Map(all.map((r) => [r.id, r]));
  const successor = new Map(all.filter((r) => r.supersedesId).map((r) => [r.supersedesId!, r]));
  let head = byId.get(id);
  while (head && successor.has(head.id)) head = successor.get(head.id);
  const out = [];
  for (let n = head; n; n = n.supersedesId ? byId.get(n.supersedesId) : undefined) out.push(n);
  return out;
}

export const dateOnly = (d: Date) => d.toISOString().slice(0, 10);
export const timeOnly = (d: Date) => d.toISOString().slice(11, 19);
