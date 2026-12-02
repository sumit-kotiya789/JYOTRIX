import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { addChartNoteAction, deleteChartNoteAction, switchConfigAction } from "@/app/[locale]/pro/actions";
import { ChartBlock } from "@/components/kundali/ChartBlock";
import { DashaList } from "@/components/kundali/DashaList";
import { Loading } from "@/components/Loading";
import { ManglikSummary } from "@/components/ManglikSummary";
import { ConfigSwitcher } from "@/components/pro/ConfigSwitcher";
import { NotesPanel } from "@/components/pro/NotesPanel";
import { TechnicalTables } from "@/components/pro/TechnicalTables";
import { Link } from "@/i18n/navigation";
import { getPrefs } from "@/lib/matching";
import { AYANAMSHAS, getChartWorkspace, HOUSE_SYSTEMS, NODE_TYPES, PRESETS, requirePandit, YEAR_DAYS } from "@/lib/pro";

type Props = PageProps<"/[locale]/pro/charts/[chartId]">;

export default function WorkspacePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Workspace params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const pill = "rounded-full border border-line px-3 py-1.5 text-sm hover:border-accent";

async function Workspace({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale, chartId }, sp] = await Promise.all([params, searchParams]);
  const user = await requirePandit(locale, `/pro/charts/${chartId}`);
  const [ws, prefs, t, tk] = await Promise.all([
    getChartWorkspace(user.id, chartId),
    getPrefs(user.id),
    getTranslations("pro"),
    getTranslations("kundali"),
  ]);
  if (!ws) notFound();
  const { chart, record, result } = ws;
  const unknown = record.timeAccuracy === "UNKNOWN";
  const style = user.chartStyle === "south" ? "south" : "north";
  const cfg = result.chart.config;
  const manglik = result.chart.manglik?.find((m) => m.houses === prefs.manglikHouses);
  const snapshotLabel = (c: (typeof record.charts)[number]) =>
    [c.preset, c.ayanamsha, c.houseSystem, c.nodeType].map((x) => t(`values.${x}`)).join(" · ");
  const values = Object.fromEntries(
    [...PRESETS, ...AYANAMSHAS, ...HOUSE_SYSTEMS, ...NODE_TYPES, ...YEAR_DAYS.map(String)].map((x) => [
      x,
      t(`values.${x.replace(".", "_")}`),
    ]),
  );

  return (
    <div className="mx-auto max-w-[110rem] space-y-4 px-4 py-6 md:px-6">
      <header className="card flex flex-wrap items-start justify-between gap-3 p-5">
        <div>
          <nav className="text-sm">
            {record.client ? (
              <Link href={`/pro/clients/${record.client.id}`} className="text-muted hover:text-accent">
                ← {record.client.name}
              </Link>
            ) : (
              <Link href="/pro/clients" className="text-muted hover:text-accent">
                ← {t("clientsTitle")}
              </Link>
            )}
          </nav>
          <h1 className="text-3xl text-accent">{record.name}</h1>
          <p className="text-sm text-muted">
            {record.placeName} · {t("version", { n: record.version })} · {snapshotLabel(chart)}
          </p>
          {record.supersededBy && <p className="mt-1 text-sm text-accent">{tk("olderVersion")}</p>}
        </div>
        <div className="flex flex-wrap gap-2" data-testid="report-actions">
          <a href={`/api/pro/reports/${chart.id}?locale=en`} className={pill} data-testid="pdf-en">
            {t("pdfEnglish")}
          </a>
          <a href={`/api/pro/reports/${chart.id}?locale=hi`} className={pill} data-testid="pdf-hi">
            {t("pdfHindi")}
          </a>
          <Link href={`/print/chart/${chart.id}`} className={pill}>
            {t("printView")}
          </Link>
          {!record.supersededBy && (
            <Link href={`/kundali/${record.id}/edit`} className={pill}>
              {t("editBirth")}
            </Link>
          )}
        </div>
      </header>

      {/* Desktop: three panels (charts | tables + dasha | notes); stacked below 1280px. */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,26rem)_minmax(0,1fr)_22rem]">
        <div className="space-y-4">
          <section className="card p-4" aria-label={tk("d1")}>
            <h2 className="mb-2 text-xl">{tk("d1")}</h2>
            <ChartBlock chart={result.chart} varga="D1" unknownTime={unknown} chartStyle={style} tzId={record.tzId} />
          </section>
          <section className="card p-4" aria-label={tk("d9")}>
            <h2 className="mb-2 text-xl">{tk("d9")}</h2>
            <ChartBlock chart={result.chart} varga="D9" unknownTime={unknown} chartStyle={style} tzId={record.tzId} />
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <section className="card p-5">
            <h2 className="mb-3 text-xl">{t("config")}</h2>
            {sp.error === "config" && (
              <p role="alert" className="mb-2 text-sm text-accent">
                {t("configError")}
              </p>
            )}
            {sp.error === "engine" && (
              <p role="alert" className="mb-2 text-sm text-accent">
                {t("engineError")}
              </p>
            )}
            <ConfigSwitcher
              action={switchConfigAction.bind(null, locale, chart.id, record.id)}
              options={{
                presets: PRESETS,
                ayanamshas: AYANAMSHAS,
                houseSystems: HOUSE_SYSTEMS,
                nodeTypes: NODE_TYPES,
                yearDays: YEAR_DAYS,
              }}
              current={{
                preset: cfg.preset ?? "PARASHARI",
                ayanamsha: cfg.ayanamsha ?? "LAHIRI",
                house_system: cfg.house_system ?? "WHOLE_SIGN",
                node_type: cfg.node_type ?? "MEAN",
                dasha_year_days: cfg.dasha_year_days ?? 365.25,
                bhava_chalit: cfg.bhava_chalit ?? false,
              }}
              labels={{
                preset: t("preset"),
                ayanamsha: t("ayanamsha"),
                houseSystem: t("houseSystem"),
                nodeType: t("nodeType"),
                yearDays: t("yearDays"),
                bhavaChalit: t("bhavaChalit"),
                submit: t("switch"),
                presetNote: t("presetNote"),
                values,
              }}
            />
            {record.charts.length > 1 && (
              <div className="mt-4 border-t border-line pt-3">
                <h3 className="mb-1 text-sm text-muted">{t("snapshots")}</h3>
                <ul className="flex flex-wrap gap-2" data-testid="snapshots">
                  {record.charts.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/pro/charts/${c.id}`}
                        aria-current={c.id === chart.id ? "page" : undefined}
                        className="block rounded-full border border-line px-3 py-1 text-xs aria-[current=page]:border-accent aria-[current=page]:text-accent"
                      >
                        {snapshotLabel(c)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-xl">{t("technical")}</h2>
            <TechnicalTables chart={result.chart} unknownTime={unknown} tzId={record.tzId} />
          </section>

          <div className="grid gap-4 2xl:grid-cols-2">
            <section className="card p-5" data-testid="dasha">
              <h2 className="mb-1 text-xl">{tk("dasha")}</h2>
              <DashaList dasha={result.dasha} now={new Date()} tzId={record.tzId} />
            </section>
            {manglik && (
              <section className="card h-fit p-5" data-testid="manglik">
                <h2 className="mb-2 text-xl">{t("manglik")}</h2>
                <ManglikSummary m={manglik} />
              </section>
            )}
          </div>
        </div>

        <NotesPanel
          title={t("chartNotes")}
          testId="chart-notes"
          notes={chart.notes}
          add={addChartNoteAction.bind(null, locale, chart.id)}
          remove={(noteId) => deleteChartNoteAction.bind(null, locale, chart.id, noteId)}
        />
      </div>
    </div>
  );
}
