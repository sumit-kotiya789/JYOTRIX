import { getFormatter, getTranslations } from "next-intl/server";
import Form from "next/form";
import { Suspense } from "react";
import { invitePanditAction, resendInviteAction, setDisabledAction } from "@/app/[locale]/admin/actions";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { listUsers, requireAdmin, ROLES } from "@/lib/admin";

type Props = PageProps<"/[locale]/admin/users">;

export default function UsersPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Users params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const DONE = ["invited", "promoted", "alreadyPandit", "admin", "resent", "disabled", "enabled"] as const;
const small = "rounded-full border border-line px-3 py-1 text-xs hover:border-accent";

async function Users({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const me = await requireAdmin(locale, "/admin/users");
  const q = typeof sp.q === "string" ? sp.q : "";
  const role = typeof sp.role === "string" ? sp.role : "";
  const [users, t, format] = await Promise.all([listUsers({ q, role }), getTranslations("admin"), getFormatter()]);
  const done = DONE.find((d) => d === sp.done);

  const status = (u: (typeof users)[number]) =>
    u.banned
      ? t("status.disabled")
      : u.invitedAt
        ? t("status.invited")
        : u.emailVerified
          ? t("status.active")
          : t("status.unverified");

  const actions = (u: (typeof users)[number]) =>
    u.id === me.id || u.role === "ADMIN" ? null : (
      <div className="flex flex-wrap gap-1">
        <form action={setDisabledAction.bind(null, locale, u.id, !u.banned)}>
          <button className={small} aria-label={`${u.banned ? t("enable") : t("disable")}: ${u.email}`}>
            {u.banned ? t("enable") : t("disable")}
          </button>
        </form>
        {u.invitedAt && !u.banned && (
          <form action={resendInviteAction.bind(null, locale, u.id)}>
            <button className={small} aria-label={`${t("resend")}: ${u.email}`}>
              {t("resend")}
            </button>
          </form>
        )}
      </div>
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <nav className="text-sm">
        <Link href="/admin" className="text-muted hover:text-accent">
          ← {t("title")}
        </Link>
      </nav>
      <h1 className="text-3xl text-accent">{t("usersTitle")}</h1>
      {done && (
        <p role="status" className="card p-3 text-sm text-accent">
          {t(`done.${done}`)}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="card min-w-0 p-5">
          <Form
            action={`/${locale}/admin/users`}
            className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]"
            role="search"
          >
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t("searchHint")}
              aria-label={t("search")}
              className={inputClass}
            />
            <select name="role" defaultValue={role} aria-label={t("roleFilter")} className={inputClass}>
              <option value="">{t("allRoles")}</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`roles.${r}`)}
                </option>
              ))}
            </select>
            <button className={`${buttonClass} sm:w-auto sm:px-5`}>{t("search")}</button>
          </Form>

          {users.length === 0 ? (
            <p className="text-sm text-muted">{t("noUsers")}</p>
          ) : (
            <>
              <table className="hidden w-full text-sm md:table" data-testid="user-table">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-normal">{t("name")}</th>
                    <th className="py-1 pr-3 font-normal">{t("email")}</th>
                    <th className="py-1 pr-3 font-normal">{t("role")}</th>
                    <th className="py-1 pr-3 font-normal">{t("statusLabel")}</th>
                    <th className="py-1 pr-3 font-normal">{t("joined")}</th>
                    <th className="py-1 font-normal">
                      <span className="sr-only">{t("actions")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id} className="border-t border-line" data-email={u.email}>
                      <td className="py-2 pr-3">{u.name}</td>
                      <td className="pr-3 break-all">{u.email}</td>
                      <td className="pr-3">{t(`roles.${u.role}`)}</td>
                      <td className={`pr-3 ${u.banned ? "text-accent" : ""}`} data-status>
                        {status(u)}
                      </td>
                      <td className="pr-3 text-muted">{format.dateTime(u.createdAt, { dateStyle: "medium" })}</td>
                      <td>{actions(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <ul className="space-y-2 md:hidden" data-testid="user-cards">
                {users.map((u) => (
                  <li key={u.id} className="rounded-xl border border-line p-3" data-email={u.email}>
                    <span className="block">{u.name}</span>
                    <span className="block text-xs break-all text-muted">{u.email}</span>
                    <span className="mb-2 block text-xs text-muted">
                      {t(`roles.${u.role}`)} · <span data-status>{status(u)}</span>
                    </span>
                    {actions(u)}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card h-fit p-5">
          <h2 className="text-xl">{t("invite")}</h2>
          <p className="mb-3 text-xs text-muted">{t("inviteNote")}</p>
          {sp.error === "invalid" && (
            <p role="alert" className="mb-2 text-sm text-accent">
              {t("invalid")}
            </p>
          )}
          <form action={invitePanditAction.bind(null, locale)} className="space-y-3" data-testid="invite-form">
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t("name")}</span>
              <input name="name" required maxLength={100} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t("email")}</span>
              <input name="email" type="email" required maxLength={200} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm text-muted">{t("emailLanguage")}</span>
              <select name="locale" defaultValue={locale} className={inputClass}>
                <option value="en">English</option>
                <option value="hi">हिन्दी</option>
              </select>
            </label>
            <button className={buttonClass}>{t("sendInvite")}</button>
          </form>
        </section>
      </div>
    </div>
  );
}
