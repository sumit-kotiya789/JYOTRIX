import { notFound } from "next/navigation";
import { z } from "zod";
import { db } from "./db";
import type { KundaliResult } from "./kundali";
import { requireUser } from "./session";

// Jyotrix Pro (Pandit panel). Every query is scoped to the signed-in Pandit's own data
// (spec §9: a Pandit can only see own clients); other ids behave as "not found".
export const isPandit = (role: unknown) => role === "PANDIT" || role === "ADMIN";

export async function requirePandit(locale: string, next: string) {
  const user = await requireUser(locale, next);
  if (!isPandit(user.role)) notFound();
  return user;
}

const optional = <T extends z.ZodType>(schema: T) =>
  z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), schema.optional());

export const clientInput = z.object({
  name: z.string().trim().min(1).max(100),
  phone: optional(
    z
      .string()
      .trim()
      .max(30)
      .regex(/^[+\d][\d\s()-]*$/),
  ),
  email: optional(z.string().trim().max(200).pipe(z.email())),
});
export type ClientInput = z.infer<typeof clientInput>;

export const noteInput = z.object({ body: z.string().trim().min(1).max(5000) });

export function listClients(panditId: string, q?: string) {
  const term = q?.trim().slice(0, 100);
  return db.client.findMany({
    where: {
      panditId,
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: "insensitive" } },
              { phone: { contains: term } },
              { email: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: { _count: { select: { birthRecords: { where: { supersededBy: null } } } } },
    orderBy: { updatedAt: "desc" },
    take: 200,
  });
}

export function getClient(panditId: string, id: string) {
  return db.client.findFirst({
    where: { id, panditId },
    include: {
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      birthRecords: {
        where: { supersededBy: null },
        orderBy: { createdAt: "desc" },
        include: { charts: { orderBy: { createdAt: "desc" }, take: 1, select: { id: true } } },
      },
    },
  });
}

export const createClient = (panditId: string, input: ClientInput) =>
  db.client.create({ data: { panditId, name: input.name, phone: input.phone ?? null, email: input.email ?? null } });

export async function updateClient(panditId: string, id: string, input: ClientInput) {
  const { count } = await db.client.updateMany({
    where: { id, panditId },
    data: { name: input.name, phone: input.phone ?? null, email: input.email ?? null },
  });
  if (count === 0) throw new Error("client not found");
}

export async function addClientNote(panditId: string, clientId: string, body: string) {
  const client = await db.client.findFirst({ where: { id: clientId, panditId }, select: { id: true } });
  if (!client) throw new Error("client not found");
  await db.$transaction([
    db.clientNote.create({ data: { clientId, authorId: panditId, body } }),
    db.client.update({ where: { id: clientId }, data: { updatedAt: new Date() } }),
  ]);
}

export async function deleteClientNote(panditId: string, noteId: string) {
  await db.clientNote.deleteMany({ where: { id: noteId, client: { panditId } } });
}

/** A chart of one of the user's records, with its record, notes and sibling snapshots. */
export async function getChartWorkspace(userId: string, chartId: string) {
  const chart = await db.chart.findFirst({
    where: { id: chartId, birthRecord: { ownerUserId: userId } },
    include: {
      notes: { orderBy: { createdAt: "desc" }, include: { author: { select: { name: true } } } },
      birthRecord: {
        include: {
          client: {
            select: {
              id: true,
              name: true,
              notes: { orderBy: { createdAt: "asc" }, select: { id: true, body: true } },
            },
          },
          place: true,
          supersededBy: { select: { id: true } },
          charts: {
            orderBy: { createdAt: "asc" },
            select: { id: true, preset: true, ayanamsha: true, houseSystem: true, nodeType: true, config: true },
          },
        },
      },
    },
  });
  if (!chart) return null;
  return { chart, record: chart.birthRecord, result: chart.resultJson as unknown as KundaliResult };
}

export async function addChartNote(userId: string, chartId: string, body: string) {
  const chart = await db.chart.findFirst({
    where: { id: chartId, birthRecord: { ownerUserId: userId } },
    select: { id: true },
  });
  if (!chart) throw new Error("chart not found");
  await db.chartNote.create({ data: { chartId, authorId: userId, body } });
}

export async function deleteChartNote(userId: string, noteId: string) {
  await db.chartNote.deleteMany({ where: { id: noteId, authorId: userId } });
}

export const getPanditProfile = (userId: string) => db.panditProfile.findUnique({ where: { userId } });

// Config switcher (spec §5): every engine option; switching stores a new chart snapshot.
export const PRESETS = ["PARASHARI", "KP", "CUSTOM"] as const;
export const AYANAMSHAS = [
  "LAHIRI",
  "LAHIRI_1940",
  "LAHIRI_VP285",
  "LAHIRI_ICRC",
  "KP",
  "KP_VP291",
  "RAMAN",
  "TRUE_CHITRAPAKSHA",
  "YUKTESHWAR",
  "FAGAN_BRADLEY",
] as const;
export const HOUSE_SYSTEMS = ["WHOLE_SIGN", "SRIPATI", "PLACIDUS"] as const;
export const NODE_TYPES = ["MEAN", "TRUE"] as const;
export const YEAR_DAYS = [365.25, 365.2425, 360] as const;

const configForm = z.object({
  preset: z.enum(PRESETS),
  ayanamsha: z.enum(AYANAMSHAS).optional(),
  house_system: z.enum(HOUSE_SYSTEMS).optional(),
  node_type: z.enum(NODE_TYPES),
  dasha_year_days: z.coerce
    .number()
    .refine((v): v is (typeof YEAR_DAYS)[number] => (YEAR_DAYS as readonly number[]).includes(v)),
  bhava_chalit: z.literal("on").optional(),
});

/** Switcher form -> engine config. A named preset sends only what presets leave open
 *  (node type, dasha year); CUSTOM sends every field explicitly. Null when invalid. */
export function configFromForm(form: FormData) {
  const parsed = configForm.safeParse(Object.fromEntries(form));
  if (!parsed.success) return null;
  const c = parsed.data;
  const common = { preset: c.preset, node_type: c.node_type, dasha_year_days: c.dasha_year_days };
  if (c.preset !== "CUSTOM") return common;
  if (!c.ayanamsha || !c.house_system) return null;
  return { ...common, ayanamsha: c.ayanamsha, house_system: c.house_system, bhava_chalit: c.bhava_chalit === "on" };
}
