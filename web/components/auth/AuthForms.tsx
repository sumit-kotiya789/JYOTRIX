"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth-client";
import { MODE_COOKIE, THEME_COOKIE } from "@/lib/themes";

export const inputClass =
  "w-full rounded-xl border border-muted/60 bg-bg/40 px-3 py-2.5 text-fg placeholder:text-muted/80 focus-visible:border-accent";
export const buttonClass =
  "w-full rounded-xl bg-accent px-4 py-2.5 font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-60";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md px-4 py-8">
      <div className="card p-6">
        <h1 className="mb-5 text-3xl text-accent">{title}</h1>
        {children}
      </div>
    </div>
  );
}

const noopSubscribe = () => () => {};

function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  ); // true once hydrated
  const run = (fn: (form: FormData) => Promise<string | null>) => async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      setError(await fn(new FormData(e.currentTarget)));
    } catch {
      setError("generic");
    } finally {
      setPending(false);
    }
  };
  // POST (never GET) so credentials cannot land in a URL if submitted before hydration.
  const formProps = { method: "post", "data-ready": ready } as const;
  return { pending, error, run, formProps };
}

const errorKey = (status?: number) =>
  status === 403 ? "unverified" : status === 429 ? "tooMany" : status === 401 ? "credentials" : "generic";

function ErrorText({ code }: { code: string | null }) {
  const t = useTranslations("auth.errors");
  return code ? (
    <p role="alert" className="text-sm text-accent">
      {t(code)}
    </p>
  ) : null;
}

const setCookie = (k: string, v: string) => (document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`);

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const t = useTranslations("auth");
  const { pending, error, run, formProps } = useSubmit();
  const onSubmit = run(async (f) => {
    const { data, error } = await authClient.signIn.email({
      email: String(f.get("email")),
      password: String(f.get("password")),
    });
    if (error) return errorKey(error.status);
    // Apply the account's saved preferences, then reload so the shell reflects the session.
    const u = data.user as { locale?: string; theme?: string; themeMode?: string };
    if (u.theme) setCookie(THEME_COOKIE, u.theme);
    if (u.themeMode) setCookie(MODE_COOKIE, u.themeMode);
    const locale = u.locale === "hi" ? "hi" : "en";
    setCookie("NEXT_LOCALE", locale);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload: session changes shell, theme cookies and locale
    window.location.assign(`/${locale}${next.startsWith("/") && !next.startsWith("//") ? next : "/"}`);
    return null;
  });
  return (
    <form {...formProps} onSubmit={onSubmit} className="space-y-4">
      {notice && <p className="text-sm text-muted">{notice}</p>}
      <Field label={t("email")}>
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label={t("password")}>
        <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <ErrorText code={error} />
      <button disabled={pending} className={buttonClass}>
        {pending ? t("working") : t("signIn")}
      </button>
      <div className="flex justify-between text-sm">
        <Link href="/forgot-password" className="text-muted underline hover:text-accent">
          {t("forgot")}
        </Link>
        <Link href="/signup" className="text-muted underline hover:text-accent">
          {t("signUp")}
        </Link>
      </div>
    </form>
  );
}

export function SignupForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { pending, error, run, formProps } = useSubmit();
  const onSubmit = run(async (f) => {
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    if (password.length < 10 || password.length > 128) return "weak";
    const { error } = await authClient.signUp.email({
      name: String(f.get("name")),
      email,
      password,
      locale,
      callbackURL: `/${locale}/kundali`,
    });
    if (error) return error.status === 422 ? "exists" : errorKey(error.status);
    setSentTo(email);
    return null;
  });
  if (sentTo)
    return (
      <div role="status">
        <h2 className="mb-2 text-xl">{t("checkEmailTitle")}</h2>
        <p className="text-muted">{t("checkEmailBody", { email: sentTo })}</p>
      </div>
    );
  return (
    <form {...formProps} onSubmit={onSubmit} className="space-y-4">
      <Field label={t("name")}>
        <input name="name" autoComplete="name" required maxLength={100} className={inputClass} />
      </Field>
      <Field label={t("email")}>
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label={t("password")} hint={t("passwordHint")}>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          className={inputClass}
        />
      </Field>
      <ErrorText code={error} />
      <button disabled={pending} className={buttonClass}>
        {pending ? t("working") : t("signUp")}
      </button>
      <p className="text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="underline hover:text-accent">
          {t("signIn")}
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [sent, setSent] = useState(false);
  const { pending, error, run, formProps } = useSubmit();
  const onSubmit = run(async (f) => {
    const { error } = await authClient.requestPasswordReset({
      email: String(f.get("email")),
      redirectTo: `/${locale}/reset-password`,
    });
    if (error?.status === 429) return "tooMany";
    setSent(true); // same message whether or not the account exists
    return null;
  });
  if (sent)
    return (
      <p role="status" className="text-muted">
        {t("resetSent")}
      </p>
    );
  return (
    <form {...formProps} onSubmit={onSubmit} className="space-y-4">
      <Field label={t("email")}>
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <ErrorText code={error} />
      <button disabled={pending} className={buttonClass}>
        {pending ? t("working") : t("resetSend")}
      </button>
    </form>
  );
}

export function ResetForm({ token }: { token: string | null }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const { pending, error, run, formProps } = useSubmit();
  const onSubmit = run(async (f) => {
    const newPassword = String(f.get("password"));
    if (newPassword.length < 10 || newPassword.length > 128) return "weak";
    const { error } = await authClient.resetPassword({ newPassword, token: token! });
    if (error) return error.status === 400 ? "badLink" : errorKey(error.status);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload: session changes shell, theme cookies and locale
    window.location.assign(`/${locale}/login?reset=1`);
    return null;
  });
  if (!token) return <ErrorText code="badLink" />;
  return (
    <form {...formProps} onSubmit={onSubmit} className="space-y-4">
      <Field label={t("newPassword")} hint={t("passwordHint")}>
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          className={inputClass}
        />
      </Field>
      <ErrorText code={error} />
      <button disabled={pending} className={buttonClass}>
        {pending ? t("working") : t("setPassword")}
      </button>
    </form>
  );
}

export function SignOutButton({ label }: { label: string }) {
  const locale = useLocale();
  return (
    <button
      type="button"
      className="rounded-full px-3 py-2 text-sm text-muted hover:text-accent"
      onClick={async () => {
        await authClient.signOut();
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload: session changes shell, theme cookies and locale
        window.location.assign(`/${locale}`);
      }}
    >
      {label}
    </button>
  );
}
