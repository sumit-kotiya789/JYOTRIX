"use server";

import { redirect } from "next/navigation";
import { inviteInput, invitePandit, resendInvite, setDisabled } from "@/lib/admin";
import { getSession } from "@/lib/session";

async function admin(locale: string) {
  const session = await getSession();
  if (!session) redirect(`/${locale}/login?next=/admin/users`);
  if (session.user.role !== "ADMIN") redirect(`/${locale}`);
  return session.user;
}

export async function invitePanditAction(locale: string, form: FormData) {
  await admin(locale);
  const parsed = inviteInput.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    locale: form.get("locale"),
  });
  if (!parsed.success) redirect(`/${locale}/admin/users?error=invalid`);
  const result = await invitePandit(parsed.data);
  redirect(`/${locale}/admin/users?done=${result}&q=${encodeURIComponent(parsed.data.email)}`);
}

export async function resendInviteAction(locale: string, userId: string) {
  await admin(locale);
  await resendInvite(userId);
  redirect(`/${locale}/admin/users?done=resent`);
}

export async function setDisabledAction(locale: string, userId: string, disabled: boolean) {
  await admin(locale);
  await setDisabled(userId, disabled);
  redirect(`/${locale}/admin/users?done=${disabled ? "disabled" : "enabled"}`);
}
