import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import hi from "@/messages/hi.json";
import { MODULES, navItems } from "./modules";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));

describe("i18n", () => {
  it("en and hi have the same message keys", () => {
    expect(keys(hi).sort()).toEqual(keys(en).sort());
  });
  it("every module and nav item is translated", () => {
    const all = new Set(keys(en));
    for (const m of MODULES) expect(all).toContain(`modules.${m.id}.name`);
    for (const i of [...navItems("USER"), ...navItems("PANDIT"), ...navItems("ADMIN")])
      expect(all).toContain(`nav.${i.id}`);
  });
});

describe("navigation", () => {
  it("USER tabs: Home, Kundali, Panchang, Matching, Saved", () => {
    expect(navItems("USER").map((i) => i.id)).toEqual(["home", "kundali", "panchang", "matching", "saved"]);
  });
  it("PANDIT tabs swap Matching for Clients", () => {
    expect(navItems("PANDIT").map((i) => i.id)).toEqual(["home", "kundali", "panchang", "clients", "saved"]);
    expect(navItems("ADMIN").map((i) => i.id)).toEqual(["home", "kundali", "panchang", "clients", "admin"]);
  });
});
