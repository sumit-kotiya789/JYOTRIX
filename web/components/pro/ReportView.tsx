import { getFormatter, getTranslations } from "next-intl/server";
import { astroFormat } from "@/components/kundali/astro-format";
import { ChartBlock } from "@/components/kundali/ChartBlock";
import { ManglikSummary } from "@/components/ManglikSummary";
import { Wordmark } from "@/components/Wordmark";
import { Link } from "@/i18n/navigation";
import type { PanditProfile } from "@/lib/generated/prisma/client";
import { currentPeriods } from "@/lib/kundali-view";
import { dateOnly, timeOnly } from "@/lib/kundali";
import type { MatchingPrefs } from "@/lib/matching";
import type { getChartWorkspace } from "@/lib/pro";
import { formatOffset } from "@/lib/tz";
import { PrintButton } from "./PrintButton";
import { TechnicalTables } from "./TechnicalTables";

type Workspace = NonNullable<Awaited<ReturnType<typeof getChartWorkspace>>>;

const section = "print:break-inside-avoid";
const th = "py-1 pr-3 text-left font-normal text-muted";

/** Printable Kundali report: header (Pandit name + logo), birth data, charts, tables, dasha,
 *  Manglik and chart notes. Screen shows a toolbar; print CSS hides the app chrome. */
export async function ReportView({
  ws,
  chartStyle,
  manglikHouses,
  profile,
  toolbar,
}: {
  ws: Workspace;
  chartStyle: "north" | "south";
  manglikHouses: MatchingPrefs["manglikHouses"];
  profile: PanditProfile | null;
  toolbar: boolean;
}) {
  const { chart, record, result } = ws;
  const [t, tk, f, format] = await Promise.all([
    getTranslations("pro"),
    getTranslations("kundali"),
    astroFormat(record.tzId),
    getFormatter(),
  ]);
  const unknown = record.timeAccuracy === "UNKNOWN";
  const cfg = result.chart.config;
  const manglik = result.chart.manglik?.find((m) => m.houses === manglikHouses);
  const now = new Date();
  const current = currentPeriods(result.dasha.mahadashas, now);
  const currentMd = current[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 print:max-w-none print:p-0" data-testid="report">
      {toolbar && (
        <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden" data-testid="report-toolbar">
          <PrintButton label={t("printSave")} />
          {profile && (
            <>
              <a
                href={`/api/pro/reports/${chart.id}?locale=en`}
                className="rounded-full border border-line px-3 py-2 text-sm hover:border-accent"
              >
                {t("pdfEnglish")}
              </a>
              <a
                href={`/api/pro/reports/${chart.id}?locale=hi`}
                className="rounded-full border border-line px-3 py-2 text-sm hover:border-accent"
              >
                {t("pdfHindi")}
              </a>
            </>
          )}
          <Link
            href={profile ? `/pro/charts/${chart.id}` : `/kundali/${record.id}`}
            className="text-sm text-muted hover:text-accent"
          >
            ← {t("back")}
          </Link>
        </div>
      )}

      <article className="card space-y-6 p-6 print:border-0 print:p-0 print:shadow-none">
        <header className="flex items-center justify-between gap-4 border-b border-line pb-4">
          {profile ? (
            <div className="flex items-center gap-4" data-testid="report-pandit">
              {profile.logoKey && (
                // eslint-disable-next-line @next/next/no-img-element -- user upload, served by our route
                <img src={`/api/logos/${profile.logoKey}`} alt="" className="h-16 max-w-40 object-contain" />
              )}
              <div>
                <p className="text-xl font-semibold">{profile.displayName}</p>
                {profile.phone && <p className="text-sm text-muted">{profile.phone}</p>}
              </div>
            </div>
          ) : (
            <Wordmark size="sm" latin={f.locale === "en"} />
          )}
          <div className="text-right">
            <h1 className="text-2xl text-accent">{t("reportTitle")}</h1>
            <p className="text-xs text-muted">
              {t("generated", { date: format.dateTime(now, { dateStyle: "medium" }) })}
            </p>
          </div>
        </header>

        <section className={section}>
          <h2 className="text-2xl">{record.name}</h2>
          <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div>
              <dt className="inline text-muted">{tk("born")}: </dt>
              <dd className="inline">
                {format.dateTime(new Date(`${dateOnly(record.birthDateLocal)}T12:00:00Z`), {
                  dateStyle: "long",
                  timeZone: "UTC",
                })}
                {unknown ? ` · ${tk("accuracyUNKNOWN")}` : ` · ${timeOnly(record.birthTimeLocal)}`}
                {record.timeAccuracy === "APPROX" && ` (${tk("accuracyAPPROX")})`}
              </dd>
            </div>
            <div>
              <dt className="inline text-muted">{tk("place")}: </dt>
              <dd className="inline">{record.placeName}</dd>
            </div>
            <div>
              <dt className="inline text-muted">{tk("offsetLabel")} </dt>
              <dd className="inline tabular-nums">
                {formatOffset(record.utcOffsetSeconds)}
                {record.offsetSource === "MANUAL" && ` (${tk("manualOffset")})`}
              </dd>
            </div>
            <div>
              <dt className="inline text-muted">{t("config")}: </dt>
              <dd className="inline">
                {[cfg.preset, cfg.ayanamsha, cfg.house_system, cfg.node_type].map((x) => t(`values.${x}`)).join(" · ")}
              </dd>
            </div>
          </dl>
        </section>

        <section className={`grid gap-6 sm:grid-cols-2 ${section}`}>
          <div>
            <h3 className="mb-1 text-lg">{tk("d1")}</h3>
            <ChartBlock
              chart={result.chart}
              varga="D1"
              unknownTime={unknown}
              chartStyle={chartStyle}
              tzId={record.tzId}
              fixed
            />
          </div>
          <div>
            <h3 className="mb-1 text-lg">{tk("d9")}</h3>
            <ChartBlock
              chart={result.chart}
              varga="D9"
              unknownTime={unknown}
              chartStyle={chartStyle}
              tzId={record.tzId}
              fixed
            />
          </div>
        </section>

        <section className={section}>
          <h3 className="mb-2 text-lg">{t("technical")}</h3>
          <TechnicalTables chart={result.chart} unknownTime={unknown} tzId={record.tzId} />
        </section>

        <section className={`grid gap-6 sm:grid-cols-2 ${section}`}>
          <div data-testid="report-dasha">
            <h3 className="mb-2 text-lg">{tk("dasha")}</h3>
            <table className="w-full text-sm">
              <thead>
                <tr>
                  <th className={th}>{t("mahadasha")}</th>
                  <th className={th}>{t("from")}</th>
                  <th className={th}>{t("to")}</th>
                </tr>
              </thead>
              <tbody>
                {result.dasha.mahadashas.map((md) => (
                  <tr key={md.start} className={`border-t border-line ${md === currentMd ? "font-semibold" : ""}`}>
                    <td className="py-1 pr-3">{f.L.full(md.lord)}</td>
                    <td className="pr-3 tabular-nums">{f.fmtDate(md.start)}</td>
                    <td className="tabular-nums">{f.fmtDate(md.end)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {currentMd && (
            <div>
              <h3 className="mb-2 text-lg">{t("antardashas", { lord: f.L.full(currentMd.lord) })}</h3>
              <table className="w-full text-sm">
                <tbody>
                  {(currentMd.sub ?? []).map((ad) => (
                    <tr key={ad.start} className={`border-t border-line ${ad === current[1] ? "font-semibold" : ""}`}>
                      <td className="py-1 pr-3">
                        {f.L.full(currentMd.lord)} / {f.L.full(ad.lord)}
                      </td>
                      <td className="tabular-nums">{f.fmtDate(ad.start)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {manglik && (
          <section className={section}>
            <h3 className="mb-2 text-lg">{t("manglik")}</h3>
            <ManglikSummary m={manglik} />
          </section>
        )}

        {chart.notes.length > 0 && (
          <section className={section} data-testid="report-notes">
            <h3 className="mb-2 text-lg">{t("chartNotes")}</h3>
            <ul className="space-y-2 text-sm">
              {[...chart.notes].reverse().map((n) => (
                <li key={n.id} className="whitespace-pre-wrap">
                  {n.body}
                </li>
              ))}
            </ul>
          </section>
        )}

        {record.client && record.client.notes.length > 0 && (
          <section className={section} data-testid="report-client-notes">
            <h3 className="mb-2 text-lg">{t("clientNotes")}</h3>
            <ul className="space-y-2 text-sm">
              {record.client.notes.map((n) => (
                <li key={n.id} className="whitespace-pre-wrap">
                  {n.body}
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="border-t border-line pt-3 text-xs text-muted">
          {t("reportFooter", {
            engine: result.chart.engine_version,
            ephemeris: result.chart.ephemeris_version,
          })}
        </footer>
      </article>
    </div>
  );
}
