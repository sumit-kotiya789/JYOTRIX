// Typed HTTP client for jyotrix-engine. Types are generated from engine/openapi.json
// (npm run gen:engine). The web app never imports engine code (AGPL boundary).
import type { components } from "./engine-types";

export type EngineHealth = components["schemas"]["HealthResponse"];

const ENGINE_URL = process.env.ENGINE_URL ?? "http://localhost:8000";

export async function getEngineHealth(): Promise<EngineHealth | null> {
  try {
    const res = await fetch(`${ENGINE_URL}/v1/health`, { signal: AbortSignal.timeout(1500) });
    return (await res.json()) as EngineHealth; // 503 also carries a HealthResponse body
  } catch {
    return null;
  }
}
