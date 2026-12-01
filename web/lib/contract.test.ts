import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// DB enums that store engine config must accept every value the engine accepts.
const openapi = JSON.parse(readFileSync(path.join(__dirname, "../../engine/openapi.json"), "utf8"));
const prisma = readFileSync(path.join(__dirname, "../prisma/schema.prisma"), "utf8");

const prismaEnum = (name: string) =>
  [...(prisma.match(new RegExp(`enum ${name} \\{([^}]*)\\}`))?.[1] ?? "").matchAll(/^\s*([A-Z0-9_]+)\s*$/gm)].map(
    (m) => m[1],
  );

describe("engine ↔ database enums", () => {
  for (const name of ["Ayanamsha", "HouseSystem", "NodeType", "Preset"]) {
    it(name, () => {
      expect(prismaEnum(name).sort()).toEqual([...openapi.components.schemas[name].enum].sort());
    });
  }
});
