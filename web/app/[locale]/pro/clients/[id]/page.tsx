import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addClientNoteAction, deleteClientNoteAction, updateClientAction } from "@/app/[locale]/pro/actions";
import { buttonClass } from "@/components/auth/AuthForms";
import { Loading } from "@/components/Loading";
import { ClientFields } from "@/components/pro/ClientFields";
import { NotesPanel } from "@/components/pro/NotesPanel";
import { Link } from "@/i18n/navigation";
import { dateOnly } from "@/lib/kundali";
import { getClient, requirePandit } from "@/lib/pro";

type Props = PageProps<"/[locale]/pro/clients/[id]">;

export default function ClientPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <ClientView params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClientView({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale, id }, sp] = await Promise.all([params, searchParams]);
  const user = await requirePandit(locale, `/pro/clients/${id}`);
  const client = await getClient(user.id, id);
  if (!client) notFound();
  const [t, format] = await Promise.all([getTranslations("pro"), getFormatter()]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <nav className="text-sm">
        <Link href="/pro/clients" className="text-muted hover:text-accent">
          ← {t("clientsTitle")}
        </Link>
      </nav>
      <h1 className="text-3xl text-accent">{client.name}</h1>

      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <section className="card p-5" data-testid="client-records">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl">{t("birthRecords")}</h2>
              <Link
                href={`/pro/clients/${client.id}/new`}
                className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg"
              >
                {t("newRecord")}
              </Link>
            </div>
            {client.birthRecords.length === 0 ? (
              <p className="text-sm text-muted">{t("noRecords")}</p>
            ) : (
              <ul className="divide-y divide-line">
                {client.birthRecords.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="font-medium">{r.name}</span>
                      <span className="block text-xs text-muted">
                        {format.dateTime(new Date(`${dateOnly(r.birthDateLocal)}T12:00:00Z`), {
                          dateStyle: "medium",
                          timeZone: "UTC",
                        })}{" "}
                        · {r.placeName} · {t("version", { n: r.version })}
                      </span>
                    </span>
                    {r.charts[0] && (
                      <Link
                        href={`/pro/charts/${r.charts[0].id}`}
                        className="rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent"
                      >
                        {t("openWorkspace")}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <details className="card p-5" open={sp.error === "invalid" || sp.saved === "1"}>
            <summary className="cursor-pointer text-xl">{t("clientDetails")}</summary>
            {sp.saved === "1" && (
              <p role="status" className="mt-2 text-sm text-accent">
                {t("saved")}
              </p>
            )}
            {sp.error === "invalid" && (
              <p role="alert" className="mt-2 text-sm text-accent">
                {t("invalidClient")}
              </p>
            )}
            <form action={updateClientAction.bind(null, locale, client.id)} className="mt-3 space-y-3">
              <ClientFields t={t} values={client} />
              <button className={`${buttonClass} sm:w-auto sm:px-8`}>{t("save")}</button>
            </form>
          </details>
        </div>

        <NotesPanel
          title={t("clientNotes")}
          testId="client-notes"
          notes={client.notes}
          add={addClientNoteAction.bind(null, locale, client.id)}
          remove={(noteId) => deleteClientNoteAction.bind(null, locale, client.id, noteId)}
        />
      </div>
    </div>
  );
}
