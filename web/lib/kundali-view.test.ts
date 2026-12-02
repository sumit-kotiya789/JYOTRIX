import { describe, expect, it } from "vitest";
import type { ChartResult, DashaPeriod } from "./engine-client";
import type { KundaliResult } from "./kundali";
import { chartPlacements, currentPeriods, formatDms, moonUncertainty, type AstroLabels } from "./kundali-view";

// Structural fixtures only: positions are arbitrary, not astrological reference data.
const L: AstroLabels = {
  short: (g) => g.slice(0, 2),
  full: (g) => g,
  ascShort: "As",
  asc: "Ascendant",
  retro: "R",
  num: String,
};
const point = (sign: number, d9: number, deg = 10) => ({ sign, d9_sign: d9, degree_in_sign: deg });
const chart = {
  ascendant: point(2, 5),
  grahas: [
    { name: "SUN", retrograde: false, ...point(2, 7) },
    { name: "MOON", retrograde: false, ...point(10, 3) },
    { name: "SATURN", retrograde: true, ...point(10, 3) },
    { name: "RAHU", retrograde: true, ...point(10, 8) },
  ],
} as unknown as ChartResult;

describe("chartPlacements", () => {
  it("groups by D1 sign, marks retrograde (not nodes), lagna = ascendant sign", () => {
    const { bySign, lagnaSign } = chartPlacements(chart, "D1", false, L);
    expect(lagnaSign).toBe(2);
    expect(bySign[1].map((i) => i.key)).toEqual(["ASC", "SUN"]);
    expect(bySign[9].map((i) => i.text)).toEqual(["MO", "SA(R)", "RA"]);
    expect(bySign[1][0].deg).toBe("10°");
  });
  it("D9 uses navamsa signs and no degrees", () => {
    const { bySign, lagnaSign } = chartPlacements(chart, "D9", false, L);
    expect(lagnaSign).toBe(5);
    expect(bySign[2].map((i) => i.key)).toEqual(["MOON", "SATURN"]);
    expect(bySign.flat().every((i) => i.deg === null)).toBe(true);
  });
  it("unknown time: no ascendant, Moon sign becomes house 1", () => {
    const { bySign, lagnaSign } = chartPlacements(chart, "D1", true, L);
    expect(lagnaSign).toBe(10);
    expect(bySign.flat().some((i) => i.key === "ASC")).toBe(false);
  });
});

describe("currentPeriods", () => {
  const p = (lord: string, start: string, end: string, sub: DashaPeriod[] = []) =>
    ({ lord, start, end, sub }) as DashaPeriod;
  const tree = [
    p("KETU", "2000-01-01T00:00:00Z", "2007-01-01T00:00:00Z"),
    p("VENUS", "2007-01-01T00:00:00Z", "2027-01-01T00:00:00Z", [
      p("VENUS", "2007-01-01T00:00:00Z", "2010-05-01T00:00:00Z"),
      p("SUN", "2010-05-01T00:00:00Z", "2011-05-01T00:00:00Z", [
        p("SUN", "2010-05-01T00:00:00Z", "2010-06-01T00:00:00Z"),
      ]),
    ]),
  ];
  it("walks Maha > Antar > Pratyantar", () => {
    expect(currentPeriods(tree, new Date("2010-05-15")).map((x) => x.lord)).toEqual(["VENUS", "SUN", "SUN"]);
  });
  it("end is exclusive, outside cycle is empty", () => {
    expect(currentPeriods(tree, new Date("2007-01-01T00:00:00Z"))[0].lord).toBe("VENUS");
    expect(currentPeriods(tree, new Date("1990-01-01"))).toEqual([]);
  });
});

describe("moonUncertainty", () => {
  const base = {} as KundaliResult;
  it("none without a range", () => expect(moonUncertainty(base)).toEqual({ sign: null, nakshatra: null }));
  it("reports only what changes", () => {
    const r = { ...base, moonRange: { start: { sign: 3, nakshatra: 7 }, end: { sign: 3, nakshatra: 8 } } };
    expect(moonUncertainty(r)).toEqual({ sign: null, nakshatra: [7, 8] });
  });
});

it("formatDms pads minutes with the locale's zero", () => {
  expect(formatDms(5.05, String)).toBe("5° 03′");
  const deva = (n: number) => new Intl.NumberFormat("hi-IN-u-nu-deva").format(n);
  expect(formatDms(5.05, deva)).toBe("५° ०३′");
});
