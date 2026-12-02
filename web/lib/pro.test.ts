import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ db: {} }));
vi.mock("./session", () => ({ requireUser: vi.fn() }));

const { AYANAMSHAS, clientInput, configFromForm, HOUSE_SYSTEMS, NODE_TYPES, PRESETS, YEAR_DAYS } =
  await import("./pro");

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("config switcher", () => {
  it("a named preset sends only node type and dasha year", () => {
    expect(
      configFromForm(form({ preset: "KP", ayanamsha: "RAMAN", node_type: "TRUE", dasha_year_days: "360" })),
    ).toEqual({ preset: "KP", node_type: "TRUE", dasha_year_days: 360 });
  });

  it("CUSTOM sends every field", () => {
    const c = configFromForm(
      form({
        preset: "CUSTOM",
        ayanamsha: "RAMAN",
        house_system: "SRIPATI",
        node_type: "MEAN",
        dasha_year_days: "365.2425",
        bhava_chalit: "on",
      }),
    );
    expect(c).toEqual({
      preset: "CUSTOM",
      ayanamsha: "RAMAN",
      house_system: "SRIPATI",
      node_type: "MEAN",
      dasha_year_days: 365.2425,
      bhava_chalit: true,
    });
  });

  it("rejects unknown values", () => {
    expect(configFromForm(form({ preset: "VEDIC", node_type: "MEAN", dasha_year_days: "365.25" }))).toBeNull();
    expect(configFromForm(form({ preset: "KP", node_type: "MEAN", dasha_year_days: "365" }))).toBeNull();
    expect(configFromForm(form({ preset: "CUSTOM", node_type: "MEAN", dasha_year_days: "360" }))).toBeNull();
  });

  it("offers exactly what the engine accepts", () => {
    const schemas = JSON.parse(readFileSync(path.join(__dirname, "../../engine/openapi.json"), "utf8")).components
      .schemas;
    expect([...PRESETS].sort()).toEqual([...schemas.Preset.enum].sort());
    expect([...AYANAMSHAS].sort()).toEqual([...schemas.Ayanamsha.enum].sort());
    expect([...HOUSE_SYSTEMS].sort()).toEqual([...schemas.HouseSystem.enum].sort());
    expect([...NODE_TYPES].sort()).toEqual([...schemas.NodeType.enum].sort());
    expect([...YEAR_DAYS].sort()).toEqual([...schemas.CalcConfig.properties.dasha_year_days.enum].sort());
  });
});

describe("client input", () => {
  it("trims, and treats blank phone/email as absent", () => {
    expect(clientInput.parse({ name: "  Ravi ", phone: "", email: " " })).toEqual({ name: "Ravi" });
  });
  it("validates phone and email", () => {
    expect(clientInput.safeParse({ name: "A", phone: "+91 98765-43210" }).success).toBe(true);
    expect(clientInput.safeParse({ name: "A", phone: "call me" }).success).toBe(false);
    expect(clientInput.safeParse({ name: "A", email: "not-an-email" }).success).toBe(false);
    expect(clientInput.safeParse({ name: "" }).success).toBe(false);
  });
});
