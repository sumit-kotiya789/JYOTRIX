import { randomBytes, randomUUID } from "node:crypto";
import { hash } from "@node-rs/argon2";
import { notFound } from "next/navigation";
import { z } from "zod";
import { auth } from "./auth";
import { db } from "./db";
import type { Locale } from "./generated/prisma/client";
import { requireUser } from "./session";

// Admin panel (spec A34). Every page and action checks the ADMIN role server-side.
export async function requireAdmin(locale: string, next: string) {
  const user = await requireUser(locale, next);
  if (user.role !== "ADMIN") notFound();
  return user;
}

export async function adminStats() {
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const [users, pandits, admins, disabled, newUsers, kundalis, charts, matches, clients] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { role: "PANDIT" } }),
    db.user.count({ where: { role: "ADMIN" } }),
    db.user.count({ where: { banned: true } }),
    db.user.count({ where: { createdAt: { gte: weekAgo } } }),
    db.birthRecord.count({ where: { supersededBy: null } }),
    db.chart.count(),
    db.matchResult.count(),
    db.client.count(),
  ]);
  return { users, pandits, admins, disabled, newUsers, kundalis, charts, matches, clients };
}

export const ROLES = ["USER", "PANDIT", "ADMIN"] as const;

export function listUsers({ q, role }: { q?: string; role?: string }) {
  const term = q?.trim().slice(0, 100);
  const roleFilter = ROLES.find((r) => r === role);
  return db.user.findMany({
    where: {
      ...(roleFilter ? { role: roleFilter } : {}),
      ...(term
        ? {
            OR: [{ name: { contains: term, mode: "insensitive" } }, { email: { contains: term, mode: "insensitive" } }],
          }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      emailVerified: true,
      banned: true,
      invitedAt: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export const inviteInput = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().max(200).pipe(z.email()),
  locale: z.enum(["en", "hi"]).catch("en"),
});
export type InviteResult = "invited" | "promoted" | "alreadyPandit" | "admin";

/** Set-password link with invitation wording (lib/auth.ts sendResetPassword). */
async function sendInvite(email: string, locale: string) {
  await auth.api.requestPasswordReset({ body: { email, redirectTo: `/${locale}/reset-password` } });
}

/** Existing account -> promoted to PANDIT. New email -> account with an unusable random
 *  password, email treated as verified (only the mailbox owner can use the link), invite sent. */
export async function invitePandit(input: z.infer<typeof inviteInput>): Promise<InviteResult> {
  const existing = await db.user.findUnique({ where: { email: input.email } });
  if (existing) {
    if (existing.role === "ADMIN") return "admin";
    if (existing.role === "PANDIT") return "alreadyPandit";
    await db.user.update({ where: { id: existing.id }, data: { role: "PANDIT" } });
    return "promoted";
  }
  const id = randomUUID();
  await db.user.create({
    data: {
      id,
      name: input.name,
      email: input.email,
      emailVerified: true,
      role: "PANDIT",
      locale: input.locale as Locale,
      invitedAt: new Date(),
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password: await hash(randomBytes(32).toString("base64url")),
        },
      },
    },
  });
  await sendInvite(input.email, input.locale);
  return "invited";
}

export async function resendInvite(userId: string) {
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user?.invitedAt) throw new Error("no pending invite");
  await db.user.update({ where: { id: userId }, data: { invitedAt: new Date() } });
  await sendInvite(user.email, user.locale);
}

/** Disable (sign-in blocked, all sessions revoked) or re-enable a non-admin account. */
export async function setDisabled(userId: string, disabled: boolean) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || user.role === "ADMIN") throw new Error("cannot change this account");
  await db.$transaction([
    db.user.update({
      where: { id: userId },
      data: { banned: disabled, banReason: disabled ? "Disabled by an administrator" : null },
    }),
    ...(disabled ? [db.session.deleteMany({ where: { userId } })] : []),
  ]);
}
