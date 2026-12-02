import { db } from "@/lib/db";

export type PlaceHit = {
  geonameId: number;
  name: string;
  nameHi: string | null;
  admin1: string | null;
  admin1Hi: string | null;
  country: string;
  tzId: string;
};

// Prefix autocomplete over 700k GeoNames places (trigram GIN indexes), biggest places first.
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").split(",")[0].trim().slice(0, 60);
  if (q.length < 2) return Response.json([]);
  const prefix = q.replace(/[\%_]/g, (c) => "\\" + c) + "%";
  const hits = await db.$queryRaw<PlaceHit[]>`
    SELECT "geonameId", name, "nameHi", admin1, "admin1Hi", country, "tzId"
    FROM places
    WHERE "asciiName" ILIKE ${prefix} OR name ILIKE ${prefix} OR "nameHi" LIKE ${prefix}
    ORDER BY population DESC, name
    LIMIT 10`;
  return Response.json(hits, { headers: { "cache-control": "public, max-age=86400" } });
}
