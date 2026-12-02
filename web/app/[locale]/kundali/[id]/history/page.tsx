import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { dateOnly, kundaliHistory, timeOnly } from "@/lib/kundali";
import { requireUser } from "@/lib/session";

type Params = PageProps<"/[locale]/kundali/[id]/history">["params"];

export default function HistoryPage({ params }: PageProps<"/[locale]/kundali/[id]/history">) {
  return (
    <Suspense fallback={<Loading />}>
      <History params={params} />
    </Suspense>
  );
}

async function History({ params }: { params: Params }) {
  const { locale, id } = await params;
  const user = await requireUser(locale, `/kundali/${id}/history`);
  const versions = await kundaliHistory(user.id, id);
  if (versions.length === 0) notFound();
  const [t, format] = await Promise.all([getTranslations("kundali"), getFormatter()]);
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-3xl text-accent">
        {t("history")}: {versions[0].name}
      </h1>
      <ol className="space-y-3" data-testid="history">
        {versions.map((v, i) => (
          <li key={v.id} className="card p-4">
            <Link href={`/kundali/${v.id}`} className="block hover:text-accent">
              <span className="font-medium">{t("version", { n: v.version })}</span>
              {i === 0 && <span className="ml-2 text-xs text-accent">({t("latest")})</span>}
              <span className="block text-sm text-muted">
                {v.name} · {dateOnly(v.birthDateLocal)} {v.timeAccuracy !== "UNKNOWN" && timeOnly(v.birthTimeLocal)} ·{" "}
                {v.placeName}
              </span>
              <span className="block text-xs text-muted">
                {format.dateTime(v.createdAt, { dateStyle: "medium", timeStyle: "short" })}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
