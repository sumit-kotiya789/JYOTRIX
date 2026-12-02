import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { adminStats, requireAdmin } from "@/lib/admin";

type Props = PageProps<"/[locale]/admin">;

export default function AdminPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard params={params} />
    </Suspense>
  );
}

async function Dashboard({ params }: Pick<Props, "params">) {
  const { locale } = await params;
  await requireAdmin(locale, "/admin");
  const [stats, t] = await Promise.all([adminStats(), getTranslations("admin")]);
  const nf = new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN");
  const tiles = [
    ["users", stats.users],
    ["newUsers", stats.newUsers],
    ["pandits", stats.pandits],
    ["admins", stats.admins],
    ["disabled", stats.disabled],
    ["kundalis", stats.kundalis],
    ["charts", stats.charts],
    ["matches", stats.matches],
    ["clients", stats.clients],
  ] as const;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl text-accent">{t("title")}</h1>
        <Link href="/admin/users" className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg">
          {t("manageUsers")}
        </Link>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5" data-testid="admin-stats">
        {tiles.map(([key, value]) => (
          <div key={key} className="card p-4" data-stat={key}>
            <dt className="text-sm text-muted">{t(`stats.${key}`)}</dt>
            <dd className="text-3xl tabular-nums">{nf.format(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
