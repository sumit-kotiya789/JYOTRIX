"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { EngineError } from "@/lib/engine-client";
import { createSnapshot } from "@/lib/kundali";
import { checkLogo } from "@/lib/logo";
import {
  addChartNote,
  addClientNote,
  clientInput,
  configFromForm,
  createClient,
  deleteChartNote,
  deleteClientNote,
  isPandit,
  noteInput,
  updateClient,
} from "@/lib/pro";
import { getSession } from "@/lib/session";
import { getStorage } from "@/lib/storage";

async function pandit(locale: string, next: string) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=${encodeURIComponent(next)}`);
  if (!isPandit(session.user.role)) redirect(`/${locale}`);
  return session.user;
}

const fields = (form: FormData) => Object.fromEntries([...form].filter(([, v]) => typeof v === "string"));

export async function createClientAction(locale: string, form: FormData) {
  const user = await pandit(locale, "/pro/clients");
  const parsed = clientInput.safeParse(fields(form));
  if (!parsed.success) redirect(`/${locale}/pro/clients?error=invalid`);
  const client = await createClient(user.id, parsed.data);
  redirect(`/${locale}/pro/clients/${client.id}`);
}

export async function updateClientAction(locale: string, clientId: string, form: FormData) {
  const user = await pandit(locale, `/pro/clients/${clientId}`);
  const parsed = clientInput.safeParse(fields(form));
  if (!parsed.success) redirect(`/${locale}/pro/clients/${clientId}?error=invalid`);
  await updateClient(user.id, clientId, parsed.data);
  redirect(`/${locale}/pro/clients/${clientId}?saved=1`);
}

export async function addClientNoteAction(locale: string, clientId: string, form: FormData) {
  const user = await pandit(locale, `/pro/clients/${clientId}`);
  const parsed = noteInput.safeParse(fields(form));
  if (parsed.success) await addClientNote(user.id, clientId, parsed.data.body);
  redirect(`/${locale}/pro/clients/${clientId}`);
}

export async function deleteClientNoteAction(locale: string, clientId: string, noteId: string) {
  const user = await pandit(locale, `/pro/clients/${clientId}`);
  await deleteClientNote(user.id, noteId);
  redirect(`/${locale}/pro/clients/${clientId}`);
}

export async function addChartNoteAction(locale: string, chartId: string, form: FormData) {
  const user = await pandit(locale, `/pro/charts/${chartId}`);
  const parsed = noteInput.safeParse(fields(form));
  if (parsed.success) await addChartNote(user.id, chartId, parsed.data.body);
  redirect(`/${locale}/pro/charts/${chartId}`);
}

export async function deleteChartNoteAction(locale: string, chartId: string, noteId: string) {
  const user = await pandit(locale, `/pro/charts/${chartId}`);
  await deleteChartNote(user.id, noteId);
  redirect(`/${locale}/pro/charts/${chartId}`);
}

export async function switchConfigAction(locale: string, chartId: string, birthRecordId: string, form: FormData) {
  const user = await pandit(locale, `/pro/charts/${chartId}`);
  const config = configFromForm(form);
  if (!config) redirect(`/${locale}/pro/charts/${chartId}?error=config`);
  let id: string;
  try {
    id = await createSnapshot(user.id, birthRecordId, config);
  } catch (e) {
    redirect(`/${locale}/pro/charts/${chartId}?error=${e instanceof EngineError ? "engine" : "config"}`);
  }
  redirect(`/${locale}/pro/charts/${id}`);
}

const profileInput = z.object({
  displayName: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(1000).optional(),
});

export async function saveProfileAction(locale: string, form: FormData) {
  const user = await pandit(locale, "/pro/profile");
  const parsed = profileInput.safeParse(fields(form));
  if (!parsed.success) redirect(`/${locale}/pro/profile?error=invalid`);
  const current = await db.panditProfile.findUnique({ where: { userId: user.id } });
  let logoKey = current?.logoKey ?? null;
  const storage = await getStorage();

  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    const logo = checkLogo(new Uint8Array(await file.arrayBuffer()));
    if (!logo.ok) redirect(`/${locale}/pro/profile?error=${logo.error}`);
    const id = randomBytes(12).toString("hex");
    await storage.put(`logos/${id}`, logo.data, logo.contentType);
    if (logoKey) await storage.delete(`logos/${logoKey}`);
    logoKey = id;
  } else if (form.get("removeLogo") === "on" && logoKey) {
    await storage.delete(`logos/${logoKey}`);
    logoKey = null;
  }

  const data = {
    displayName: parsed.data.displayName,
    phone: parsed.data.phone || null,
    bio: parsed.data.bio || null,
    logoKey,
  };
  await db.panditProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
  redirect(`/${locale}/pro/profile?saved=1`);
}
