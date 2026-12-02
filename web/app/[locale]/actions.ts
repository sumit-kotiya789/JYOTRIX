"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { EngineError } from "@/lib/engine-client";
import { createKundali, kundaliInput } from "@/lib/kundali";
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
  let id: string;
  try {
    id = (await createKundali(session.user.id, parsed.data)).id;
  } catch (e) {
    return { error: e instanceof EngineError ? "engine" : "save", fields: raw };
  }
  redirect(`/${locale}/kundali/${id}`);
}
