import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ db: {} }));
vi.mock("./auth", () => ({ auth: {} }));
vi.mock("./session", () => ({ requireUser: vi.fn() }));

const { inviteInput, ROLES } = await import("./admin");

describe("admin invite input", () => {
  it("trims and lower-cases the email; unknown locale falls back to English", () => {
    expect(inviteInput.parse({ name: " Ravi ", email: " Ravi@Example.TEST ", locale: "fr" })).toEqual({
      name: "Ravi",
      email: "ravi@example.test",
      locale: "en",
    });
  });
  it("rejects a missing name or a bad email", () => {
    expect(inviteInput.safeParse({ name: "", email: "a@b.test", locale: "en" }).success).toBe(false);
    expect(inviteInput.safeParse({ name: "A", email: "not-an-email", locale: "hi" }).success).toBe(false);
  });
  it("roles match the database enum", () => {
    expect([...ROLES]).toEqual(["USER", "PANDIT", "ADMIN"]);
  });
});
