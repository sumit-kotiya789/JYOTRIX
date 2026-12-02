import { getFormatter, getTranslations } from "next-intl/server";
import Form from "next/form";
import { Suspense } from "react";
import { createClientAction } from "@/app/[locale]/pro/actions";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";
import { Loading } from "@/components/Loading";
import { ClientFields } from "@/components/pro/ClientFields";
import { Link } from "@/i18n/navigation";
import { listClients, requirePandit } from "@/lib/pro";

type Props = PageProps<"/[locale]/pro/clients">;

export default function ClientsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Clients params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Clients({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const user = await requirePandit(locale, "/pro/clients");
  const q = typeof sp.q === "string" ? sp.q : "";
  const [clients, t, format] = await Promise.all([listClients(user.id, q), getTranslations("pro"), getFormatter()]);
  const updated = (d: Date) => format.dateTime(d, { dateStyle: "medium" });

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-accent">{t("clientsTitle")}</h1>
        <Link href="/pro/profile" className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent">
          {t("profileTitle")}
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="card p-5">
          <Form action={`/${locale}/pro/clients`} className="mb-4 flex gap-2" role="search">
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t("searchHint")}
              aria-label={t("search")}
              className={inputClass}
            />
            <button className={`${buttonClass} w-auto px-5`}>{t("search")}</button>
          </Form>

          {clients.length === 0 ? (
            <p className="text-sm text-muted">{q ? t("noResults") : t("noClients")}</p>
          ) : (
            <>
              {/* desktop/tablet: data table */}
              <table className="hidden w-full text-sm md:table" data-testid="client-table">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-normal">{t("name")}</th>
                    <th className="py-1 pr-3 font-normal">{t("phone")}</th>
                    <th className="py-1 pr-3 font-normal">{t("email")}</th>
                    <th className="py-1 pr-3 text-right font-normal">{t("records")}</th>
                    <th className="py-1 text-right font-normal">{t("updated")}</th>
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id} className="border-t border-line">
                      <td className="py-2 pr-3">
                        <Link href={`/pro/clients/${c.id}`} className="text-accent hover:underline">
                          {c.name}
                        </Link>
                      </td>
                      <td className="pr-3 tabular-nums">{c.phone}</td>
                      <td className="pr-3">{c.email}</td>
                      <td className="pr-3 text-right tabular-nums">{c._count.birthRecords}</td>
                      <td className="text-right text-muted">{updated(c.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {/* mobile: card list */}
              <ul className="space-y-2 md:hidden" data-testid="client-cards">
                {clients.map((c) => (
                  <li key={c.id}>
                    <Link href={`/pro/clients/${c.id}`} className="block rounded-xl border border-line p-3">
                      <span className="text-accent">{c.name}</span>
                      <span className="block text-xs text-muted">{[c.phone, c.email].filter(Boolean).join(" · ")}</span>
                      <span className="block text-xs text-muted">
                        {t("recordCount", { n: c._count.birthRecords })} · {updated(c.updatedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card h-fit p-5">
          <h2 className="mb-3 text-xl">{t("newClient")}</h2>
          {sp.error === "invalid" && (
            <p role="alert" className="mb-2 text-sm text-accent">
              {t("invalidClient")}
            </p>
          )}
          <form action={createClientAction.bind(null, locale)} className="space-y-3" data-testid="new-client">
            <ClientFields t={t} />
            <button className={buttonClass}>{t("createClient")}</button>
          </form>
        </section>
      </div>
    </div>
  );
}
