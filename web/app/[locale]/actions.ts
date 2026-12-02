"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { EngineError } from "@/lib/engine-client";
import { createKundali, kundaliInput } from "@/lib/kundali";
import { prefsFromForm, runMatch, SYSTEMS } from "@/lib/matching";
import { getSession } from "@/lib/session";
import { MODES, THEMES } from "@/lib/themes";

const prefs = z.object({
  theme: z.enum(THEMES).optional(),
  themeMode: z.enum(MODES).optional(),
  locale: z.enum(["en", "hi"]).optional(),
  chartStyle: z.enum(["north", "south"]).optional(),
});

/** Persist UI preferences for signed-in users (anonymous users keep cookies only). */
export async function savePrefs(input: z.infer<typeof prefs>) {
  const session = await getSession();
  if (!session) return;
  await db.user.update({ where: { id: session.user.id }, data: prefs.parse(input) });
}

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;

export async function saveKundali(locale: string, _prev: FormState, form: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/kundali`);
  const raw = Object.fromEntries(form) as Record<string, string>;
  const parsed = kundaliInput.safeParse(raw);
  if (!parsed.success) return { error: `invalid.${String(parsed.error.issues[0].path[0] ?? "form")}`, fields: raw };
  const clientId = raw.clientId || undefined; // Pandit adding a client's birth record
  let id: string;
  let chartId: string;
  try {
    const record = await createKundali(session.user.id, parsed.data, clientId);
    id = record.id;
    chartId = record.charts[0].id;
  } catch (e) {
    return { error: e instanceof EngineError ? "engine" : "save", fields: raw };
  }
  if (clientId) redirect(`/${locale}/pro/charts/${chartId}`);
  const role = raw.matchRole;
  if (role === "groom" || role === "bride") {
    const other = /^[a-z0-9]{1,40}$/.test(raw.matchOther ?? "") ? raw.matchOther : "";
    const otherRole = role === "groom" ? "bride" : "groom";
    redirect(`/${locale}/kundali/matching?${role}=${id}${other ? `&${otherRole}=${other}` : ""}`);
  }
  redirect(`/${locale}/kundali/${id}`);
}

const matchInput = z
  .object({ groom: z.string().min(1).max(40), bride: z.string().min(1).max(40), system: z.enum(SYSTEMS) })
  .refine((v) => v.groom !== v.bride);

export async function matchAction(locale: string, form: FormData) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/kundali/matching`);
  const parsed = matchInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect(`/${locale}/kundali/matching?error=pick`);
  const { groom, bride, system } = parsed.data;
  let id: string;
  try {
    id = (await runMatch(session.user.id, groom, bride, system)).id;
  } catch (e) {
    redirect(`/${locale}/kundali/matching?error=${e instanceof EngineError ? "engine" : "pick"}`);
  }
  redirect(`/${locale}/kundali/matching/${id}`);
}

export async function saveMatchingPrefs(locale: string, form: FormData) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/kundali/matching`);
  await db.user.update({ where: { id: session.user.id }, data: { matchingPrefs: prefsFromForm(form) } });
  redirect(`/${locale}/kundali/matching?saved=1`);
}

export async function saveDefaultPlace(locale: string, form: FormData) {
  const session = await getSession();
  const place = z.coerce.number().int().positive().safeParse(form.get("place"));
  if (!session || !place.success) return;
  await db.user.update({ where: { id: session.user.id }, data: { defaultPlaceId: place.data } });
  redirect(`/${locale}/panchang?place=${place.data}&date=${String(form.get("date") ?? "")}`);
}
