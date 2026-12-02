import { describe, expect, it } from "vitest";
import { formatOffset, localToUtc, localToUtcWithOffset, offsetAt, parseOffset } from "./tz";

// Zone rules below are IANA tzdb facts (Asia/Kolkata history, US/UK DST), not astrology data.
describe("historical offsets come from tzdb with second precision", () => {
  it("Kolkata history", () => {
    expect(localToUtc("1900-06-01", "12:00:00", "Asia/Kolkata").offsetSeconds).toBe(5 * 3600 + 21 * 60 + 10); // Madras time
    expect(localToUtc("1943-06-01", "12:00:00", "Asia/Kolkata").offsetSeconds).toBe(6.5 * 3600); // war time
    expect(localToUtc("1950-06-01", "12:00:00", "Asia/Kolkata").offsetSeconds).toBe(5.5 * 3600);
  });
  it("converts to the right UTC instant", () => {
    const r = localToUtc("1950-06-01", "05:30:00", "Asia/Kolkata");
    expect(r.utc.toISOString()).toBe("1950-06-01T00:00:00.000Z");
    expect(r.status).toBe("ok");
  });
  it("crosses midnight backwards", () => {
    expect(localToUtc("2000-01-01", "02:00:00", "Asia/Kolkata").utc.toISOString()).toBe("1999-12-31T20:30:00.000Z");
  });
});

describe("DST edges", () => {
  it("summer offset", () =>
    expect(localToUtc("1990-07-01", "12:00", "America/New_York").offsetSeconds).toBe(-4 * 3600));
  it("nonexistent local time (spring forward) is flagged", () => {
    const r = localToUtc("2021-03-14", "02:30", "America/New_York");
    expect(r.status).toBe("nonexistent");
    expect(r.offsetSeconds).toBe(-5 * 3600);
  });
  it("ambiguous local time (fall back) takes the first occurrence", () => {
    const r = localToUtc("2021-11-07", "01:30", "America/New_York");
    expect(r.status).toBe("ambiguous");
    expect(r.utc.toISOString()).toBe("2021-11-07T05:30:00.000Z");
  });
  it("UK double summer time 1941", () => expect(offsetAt("Europe/London", Date.UTC(1941, 6, 1))).toBe(7200));
});

describe("offset helpers", () => {
  it("round trips", () => {
    for (const s of [0, 19800, -14400, 19270, 23400]) expect(parseOffset(formatOffset(s))).toBe(s);
  });
  it("rejects junk", () => {
    expect(parseOffset("5:30")).toBeNull();
    expect(parseOffset("+15:00")).toBeNull();
  });
  it("manual offset", () => {
    expect(localToUtcWithOffset("1950-06-01", "05:30", 4 * 3600 + 51 * 60).toISOString()).toBe(
      "1950-06-01T00:39:00.000Z",
    );
  });
  it("year below 100 is not shifted", () => {
    expect(localToUtcWithOffset("0050-01-01", "00:00", 0).getUTCFullYear()).toBe(50);
  });
});
