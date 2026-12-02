// Typed HTTP client for jyotrix-engine. Types are generated from engine/openapi.json
// (npm run gen:engine). The web app never imports engine code (AGPL boundary).
import type { components } from "./engine-types";

type S = components["schemas"];
export type EngineHealth = S["HealthResponse"];
export type CalcRequest = S["CalcRequest"];
export type CalcConfig = S["CalcConfig"];
export type ChartResult = S["ChartResponse"];
export type DashaResult = S["DashaResponse"];
export type DashaPeriod = S["DashaPeriod"];
export type Graha = S["GrahaPosition"]["name"];
export type ManglikResult = S["ManglikOut"];
export type PanchangRequest = S["PanchangRequest"];
export type PanchangResult = S["PanchangResponse"];
export type MatchingRequest = S["MatchingRequest"];
export type MatchingResult = S["MatchingResponse"];
export type MatchingOptions = S["MatchingOptions"];
export type CancellationId = S["CancellationOut"]["id"];

const ENGINE_URL = process.env.ENGINE_URL ?? "http://localhost:8000";

export async function getEngineHealth(): Promise<EngineHealth | null> {
  try {
    const res = await fetch(`${ENGINE_URL}/v1/health`, { signal: AbortSignal.timeout(1500) });
    return (await res.json()) as EngineHealth; // 503 also carries a HealthResponse body
  } catch {
    return null;
  }
}

export class EngineError extends Error {
  constructor(
    message: string,
    readonly status = 0,
  ) {
    super(message);
  }
}

async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(`${ENGINE_URL}${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new EngineError(`engine ${path} ${res.status}: ${await res.text()}`, res.status);
  return (await res.json()) as T;
}

export const engineChart = (body: CalcRequest) => post<ChartResult>("/v1/chart", body);
export const engineDasha = (body: CalcRequest) => post<DashaResult>("/v1/dasha/vimshottari", body);
export const enginePanchang = (body: PanchangRequest) => post<PanchangResult>("/v1/panchang", body);
export const engineMatching = (body: MatchingRequest) => post<MatchingResult>("/v1/matching", body);
