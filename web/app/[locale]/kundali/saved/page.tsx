import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { dateOnly, listKundalis } from "@/lib/kundali";
import { requireUser } from "@/lib/session";

export default function SavedPage({ params }: PageProps<"/[locale]/kundali/saved">) {
  return (
    <Suspense fallback={<Loading />}>
      <Saved params={params} />
    </Suspense>
  );
}

async function Saved({ params }: { params: PageProps<"/[locale]/kundali/saved">["params"] }) {
  const { locale } = await params;
  const user = await requireUser(locale, "/kundali/saved");
  const [list, t] = await Promise.all([listKundalis(user.id), getTranslations("kundali")]);
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-3xl text-accent">{t("savedTitle")}</h1>
        <Link href="/kundali" className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg">
          {t("newTitle")}
        </Link>
      </div>
      {list.length === 0 ? (
        <p className="card p-6 text-muted">
          {t("empty")}{" "}
          <Link href="/kundali" className="text-accent underline">
            {t("createFirst")}
          </Link>
        </p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3" data-testid="saved-list">
          {list.map((k) => (
            <li key={k.id}>
              <Link href={`/kundali/${k.id}`} className="card block p-4 hover:border-accent">
                <span className="text-lg">{k.name}</span>
                <span className="block text-sm text-muted">
                  {dateOnly(k.birthDateLocal)} · {k.placeName}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
