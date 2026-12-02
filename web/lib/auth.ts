import { hash, verify } from "@node-rs/argon2";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { sendAuthMail } from "./mail";

const FAIL_WINDOW_S = 15 * 60;
const MAX_ATTEMPTS_PER_EMAIL = 5;
const emailKey = (email: string) => `signin-email:${email.trim().toLowerCase()}`;

// Per-email sign-in limit: every attempt counts; a successful sign-in (new session) clears
// the counter, so in practice it limits failed attempts. Per-IP limits use Better Auth's rules.
const limitSignInPerEmail = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/sign-in/email") return;
  const email = typeof ctx.body?.email === "string" ? ctx.body.email : "";
  if (!email) return;
  const key = emailKey(email);
  const now = Date.now();
  const row = await db.rateLimit.findUnique({ where: { key } });
  const inWindow = row !== null && now - Number(row.lastRequest) < FAIL_WINDOW_S * 1000;
  if (inWindow && row.count >= MAX_ATTEMPTS_PER_EMAIL) {
    throw new APIError("TOO_MANY_REQUESTS", { message: "Too many sign-in attempts. Try again in 15 minutes." });
  }
  await db.rateLimit.upsert({
    where: { key },
    create: { id: crypto.randomUUID(), key, count: 1, lastRequest: BigInt(now) },
    update: inWindow ? { count: { increment: 1 } } : { count: 1, lastRequest: BigInt(now) },
  });
});

export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    password: { hash: (password) => hash(password), verify: ({ hash: h, password }) => verify(h, password) },
    // Invited Pandits (spec A34) get the same set-password link with invitation wording.
    sendResetPassword: async ({ user, url }) => {
      const row = await db.user.findUnique({ where: { id: user.id }, select: { invitedAt: true } });
      await sendAuthMail(row?.invitedAt ? "invite" : "reset", user.email, url, (user as { locale?: string }).locale);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
    expiresIn: 24 * 60 * 60,
    sendVerificationEmail: async ({ user, url }) =>
      sendAuthMail("verify", user.email, url, (user as { locale?: string }).locale),
  },
  session: { expiresIn: 30 * 24 * 60 * 60, updateAge: 24 * 60 * 60 },
  user: {
    additionalFields: {
      role: { type: "string", input: false },
      locale: { type: "string", required: false, defaultValue: "en" },
      theme: { type: "string", input: false },
      themeMode: { type: "string", input: false },
      chartStyle: { type: "string", input: false },
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: {
      "/sign-in/email": { window: FAIL_WINDOW_S, max: 10 },
      "/sign-up/email": { window: 60 * 60, max: 10 },
      "/request-password-reset": { window: FAIL_WINDOW_S, max: 5 },
    },
  },
  advanced: { cookiePrefix: "jx" },
  hooks: { before: limitSignInPerEmail },
  databaseHooks: {
    session: {
      create: {
        // Disabled accounts (spec A34) get no session on any path; runs after the password check,
        // so it never reveals account status to someone without the password.
        before: async (session) => {
          const user = await db.user.findUnique({ where: { id: session.userId }, select: { banned: true } });
          if (user?.banned)
            throw new APIError("FORBIDDEN", { message: "This account is disabled.", code: "ACCOUNT_DISABLED" });
        },
        after: async (session) => {
          const user = await db.user.findUnique({
            where: { id: session.userId },
            select: { email: true, invitedAt: true },
          });
          if (!user) return;
          await db.rateLimit.deleteMany({ where: { key: emailKey(user.email) } });
          if (user.invitedAt) await db.user.update({ where: { id: session.userId }, data: { invitedAt: null } });
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type SessionUser = typeof auth.$Infer.Session.user;
