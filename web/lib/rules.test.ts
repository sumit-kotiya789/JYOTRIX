import { describe, expect, it } from "vitest";
import { PLANETS_IN_HOUSES, PLANETS_IN_SIGNS } from "./rules";

const GRAHAS = ["SUN", "MOON", "MARS", "MERCURY", "JUPITER", "VENUS", "SATURN", "RAHU", "KETU"];
const DEVANAGARI = /[ऀ-ॿ]/;

describe.each([
  ["planets-in-houses", PLANETS_IN_HOUSES],
  ["planets-in-signs", PLANETS_IN_SIGNS],
])("%s", (_name, table) => {
  it("covers every graha x 1..12", () => {
    expect(Object.keys(table).sort()).toEqual([...GRAHAS].sort());
    for (const g of GRAHAS)
      expect(
        Object.keys(table[g])
          .map(Number)
          .sort((a, b) => a - b),
      ).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });
  it("every rule is bilingual and declares source + status", () => {
    for (const g of GRAHAS)
      for (const r of Object.values(table[g])) {
        expect(r.source, `${g}: missing source`).toBeTruthy();
        expect(r.status).toBeTruthy();
        expect(r.en.length).toBeGreaterThan(20);
        expect(r.hi).toMatch(DEVANAGARI);
      }
  });
  it("unsourced rules are flagged unverified (spec rule)", () => {
    for (const g of GRAHAS)
      for (const r of Object.values(table[g])) if (r.source === "unverified") expect(r.status).toBe("draft");
  });
});
