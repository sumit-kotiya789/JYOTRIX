import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DOSHAS, MATCHING, PLANETS_IN_HOUSES, PLANETS_IN_SIGNS, type Rule } from "./rules";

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

// Every id the engine can return has bilingual text with a declared source.
const schemas = JSON.parse(readFileSync(path.join(__dirname, "../../engine/openapi.json"), "utf8")).components.schemas;
const engineIds = (schema: string) => [...schemas[schema].properties.id.enum].sort();

describe.each([
  ["KOOTAS", "KootaOut"],
  ["PORUTHAMS", "PoruthamOut"],
  ["CANCELLATIONS", "CancellationOut"],
])("matching.yaml %s", (section, schema) => {
  it("covers every engine id, bilingual, with source and status", () => {
    expect(Object.keys(MATCHING[section]).sort()).toEqual(engineIds(schema));
    for (const r of Object.values(MATCHING[section]) as Rule[]) {
      expect(r.source && r.status).toBeTruthy();
      expect(r.hi).toMatch(DEVANAGARI);
    }
  });
});

it("cancellations cite a source (spec A29)", () => {
  for (const r of Object.values(MATCHING.CANCELLATIONS)) expect(r.source).not.toBe("unverified");
});

it("doshas.yaml covers every Manglik severity", () => {
  const severities = [...schemas.ManglikOut.properties.severity.enum];
  for (const key of [...severities, "ABOUT", "REDUCED"]) expect(DOSHAS.MANGLIK[key]?.hi).toMatch(DEVANAGARI);
});
