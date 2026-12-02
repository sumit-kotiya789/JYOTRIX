import { readFileSync } from "node:fs";
import path from "node:path";
import { parse } from "yaml";

// jyotrix-rules: interpretation text lives in ../rules-data (never in the engine).
export type Rule = { source: string; status: string; en: string; hi: string };
type Table = Record<string, Record<string, Rule>>;

const RULES_DIR = path.join(process.cwd(), "..", "rules-data");

function load(file: string): Table {
  const table = parse(readFileSync(path.join(RULES_DIR, file), "utf8")) as Table;
  delete table.meta;
  return table;
}

// Read once at module scope (static files; Cache Components treats this as build-time data).
export const PLANETS_IN_HOUSES = load("planets-in-houses.yaml");
export const PLANETS_IN_SIGNS = load("planets-in-signs.yaml");
export const MATCHING = load("matching.yaml"); // KOOTAS, PORUTHAMS, CANCELLATIONS
export const DOSHAS = load("doshas.yaml"); // MANGLIK

export const ruleText = (rule: Rule | undefined, locale: string) =>
  rule ? (locale === "hi" ? rule.hi : rule.en) : null;
