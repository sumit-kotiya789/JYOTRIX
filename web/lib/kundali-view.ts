import type { ChartItem } from "@/components/charts/KundaliCharts";
import type { ChartResult, DashaPeriod } from "./engine-client";
import type { KundaliResult } from "./kundali";

export const GRAHAS = ["SUN", "MOON", "MARS", "MERCURY", "JUPITER", "VENUS", "SATURN", "RAHU", "KETU"] as const;

export type AstroLabels = {
  short: (graha: string) => string;
  full: (graha: string) => string;
  ascShort: string;
  asc: string;
  retro: string; // "R" / "व"
  num: (n: number) => string;
};

/** Items grouped by sign (index 0 = Aries) for D1 or D9, and the sign used as house 1.
 *  Unknown birth time: no ascendant item, and house 1 falls back to the Moon's sign. */
export function chartPlacements(chart: ChartResult, varga: "D1" | "D9", unknownTime: boolean, L: AstroLabels) {
  const bySign: ChartItem[][] = Array.from({ length: 12 }, () => []);
  const signOf = (p: { sign: number; d9_sign: number }) => (varga === "D1" ? p.sign : p.d9_sign);
  const deg = (d: number) => (varga === "D1" ? `${L.num(Math.floor(d))}°` : null);
  if (!unknownTime) {
    const a = chart.ascendant;
    bySign[signOf(a) - 1].push({ key: "ASC", text: L.ascShort, deg: deg(a.degree_in_sign), title: L.asc });
  }
  for (const g of chart.grahas) {
    const retro = g.retrograde && g.name !== "RAHU" && g.name !== "KETU"; // nodes are always retrograde (mean)
    bySign[signOf(g) - 1].push({
      key: g.name,
      text: L.short(g.name) + (retro ? `(${L.retro})` : ""),
      deg: deg(g.degree_in_sign),
      title: L.full(g.name),
    });
  }
  const moon = chart.grahas.find((g) => g.name === "MOON")!;
  const lagnaSign = unknownTime ? signOf(moon) : signOf(chart.ascendant);
  return { bySign, lagnaSign };
}

/** The Maha / Antar / Pratyantar periods containing `now` (fewer if outside the cycle). */
export function currentPeriods(mahadashas: DashaPeriod[], now: Date): DashaPeriod[] {
  const out: DashaPeriod[] = [];
  let level: DashaPeriod[] | undefined = mahadashas;
  const t = now.getTime();
  while (level?.length) {
    const p: DashaPeriod | undefined = level.find(
      (x) => new Date(x.start).getTime() <= t && t < new Date(x.end).getTime(),
    );
    if (!p) break;
    out.push(p);
    level = p.sub;
  }
  return out;
}

export function moonUncertainty(result: KundaliResult) {
  const r = result.moonRange;
  if (!r) return { sign: null, nakshatra: null };
  return {
    sign: r.start.sign !== r.end.sign ? ([r.start.sign, r.end.sign] as const) : null,
    nakshatra: r.start.nakshatra !== r.end.nakshatra ? ([r.start.nakshatra, r.end.nakshatra] as const) : null,
  };
}

/** Degrees within sign as D° MM′ (minutes truncated). The epsilon stops float error such as
 *  0.05 * 60 = 2.9999… from dropping a minute. */
export const formatDms = (deg: number, num: (n: number) => string) => {
  const total = Math.floor(deg * 60 + 1e-7);
  const d = Math.floor(total / 60);
  const m = total % 60;
  return `${num(d)}° ${num(m).padStart(2, num(0))}′`;
};

/** Degrees as D° MM′ SS″ (seconds truncated), for technical tables. */
export const formatDmsSec = (deg: number, num: (n: number) => string) => {
  const total = Math.floor(deg * 3600 + 1e-6);
  const d = Math.floor(total / 3600);
  const m = Math.floor(total / 60) % 60;
  const s = total % 60;
  const two = (n: number) => num(n).padStart(2, num(0));
  return `${num(d)}° ${two(m)}′ ${two(s)}″`;
};
