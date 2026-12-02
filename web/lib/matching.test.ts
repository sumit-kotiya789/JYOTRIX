import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ db: {} }));
vi.mock("./kundali", () => ({ DEFAULT_CONFIG: {} }));

const { CANCELLATION_IDS, matchScore, parsePrefs, prefsFromForm, ruleEnabled } = await import("./matching");
const { localDate, tithiKey, isIsoDate } = await import("./panchang");

describe("matching prefs", () => {
  it("defaults: Ashtakoota, 1,2,4,7,8,12, every cancellation on", () => {
    const p = parsePrefs({});
    expect(p.system).toBe("ASHTAKOOTA");
    expect(p.manglikHouses).toBe("STANDARD");
    for (const id of CANCELLATION_IDS) expect(ruleEnabled(p, id)).toBe(true);
  });

  it("bad stored values fall back to defaults", () => {
    const p = parsePrefs({ system: "X", manglikHouses: 3, cancellations: "nope" });
    expect(p).toEqual({ system: "ASHTAKOOTA", manglikHouses: "STANDARD", cancellations: {} });
    expect(parsePrefs(null).system).toBe("ASHTAKOOTA");
  });

  it("form: unticked boxes turn rules off", () => {
    const form = new FormData();
    form.set("system", "DASHAKOOTA");
    form.set("manglikHouses", "NARROW");
    form.set("cancel.MANGLIK_BOTH", "on");
    const p = prefsFromForm(form);
    expect(p.system).toBe("DASHAKOOTA");
    expect(p.manglikHouses).toBe("NARROW");
    expect(ruleEnabled(p, "MANGLIK_BOTH")).toBe(true);
    expect(ruleEnabled(p, "NADI_SAME_RASI_DIFF_NAKSHATRA")).toBe(false);
  });

  it("score headline uses the adjusted total or the porutham count", () => {
    const ashta = { ashtakoota: { adjusted_total: 25, max_total: 36 }, dashakoota: null };
    expect(matchScore(ashta as never)).toEqual({ value: 25, max: 36 });
    const dasha = { ashtakoota: null, dashakoota: { matches: 6, poruthams: new Array(10) } };
    expect(matchScore(dasha as never)).toEqual({ value: 6, max: 10 });
  });
});

describe("panchang helpers", () => {
  it("tithi numbering: 1-15 Shukla, 16-30 Krishna", () => {
    expect(tithiKey(1)).toEqual({ paksha: "SHUKLA", name: "1" });
    expect(tithiKey(14)).toEqual({ paksha: "SHUKLA", name: "14" });
    expect(tithiKey(15)).toEqual({ paksha: "SHUKLA", name: "PURNIMA" });
    expect(tithiKey(16)).toEqual({ paksha: "KRISHNA", name: "1" });
    expect(tithiKey(29)).toEqual({ paksha: "KRISHNA", name: "14" });
    expect(tithiKey(30)).toEqual({ paksha: "KRISHNA", name: "AMAVASYA" });
  });

  it("local date of an instant in a zone", () => {
    expect(localDate("2026-12-01T19:00:00Z", "Asia/Kolkata")).toBe("2026-12-02");
    expect(localDate("2026-12-01T19:00:00Z", "America/New_York")).toBe("2026-12-01");
  });

  it("date guard keeps to the engine range", () => {
    expect(isIsoDate("2026-12-02")).toBe(true);
    expect(isIsoDate("1200-01-01")).toBe(false);
    expect(isIsoDate("2026-12-2")).toBe(false);
    expect(isIsoDate(undefined)).toBe(false);
  });
});
