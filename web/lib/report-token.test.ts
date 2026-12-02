import { beforeAll, describe, expect, it } from "vitest";
import { signReportToken, verifyReportToken } from "./report-token";

beforeAll(() => {
  process.env.BETTER_AUTH_SECRET = "test-secret-for-report-tokens";
});

describe("report tokens", () => {
  const now = Date.UTC(2026, 11, 2, 12);

  it("verifies for the same chart within two minutes", () => {
    const token = signReportToken("chart1", "user1", now);
    expect(verifyReportToken(token, "chart1", now + 119_000)).toBe("user1");
  });

  it("rejects another chart, expiry and tampering", () => {
    const token = signReportToken("chart1", "user1", now);
    expect(verifyReportToken(token, "chart2", now)).toBeNull();
    expect(verifyReportToken(token, "chart1", now + 121_000)).toBeNull();
    const [, exp, sig] = token.split(".");
    expect(verifyReportToken(`user2.${exp}.${sig}`, "chart1", now)).toBeNull();
    expect(verifyReportToken(`user1.${Number(exp) + 600}.${sig}`, "chart1", now)).toBeNull();
    expect(verifyReportToken("garbage", "chart1", now)).toBeNull();
  });
});
