import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ChartPanel } from "@/components/charts/ChartPanel";
import { ManglikSummary } from "@/components/ManglikSummary";
import { NorthChart, SouthChart } from "@/components/charts/KundaliCharts";
import { Link } from "@/i18n/navigation";
import type { DashaPeriod } from "@/lib/engine-client";
import type { getKundali } from "@/lib/kundali";
import { dateOnly, timeOnly } from "@/lib/kundali";
import { chartPlacements, currentPeriods, formatDms, moonUncertainty, type AstroLabels } from "@/lib/kundali-view";
import { placeLabel } from "@/lib/places";
import type { MatchingPrefs } from "@/lib/matching";
import { DOSHAS, PLANETS_IN_HOUSES, PLANETS_IN_SIGNS, ruleText } from "@/lib/rules";
import { formatOffset, needsHistoricIndiaWarning } from "@/lib/tz";

type Kundali = NonNullable<Awaited<ReturnType<typeof getKundali>>>;

type Props = { k: Kundali; chartStyle: "north" | "south"; now: Date; manglikHouses: MatchingPrefs["manglikHouses"] };

export async function KundaliView({ k, chartStyle, now, manglikHouses }: Props) {
  const [t, ta, tm, locale, format] = await Promise.all([
    getTranslations("kundali"),
    getTranslations("astro"),
    getTranslations("manglik"),
    getLocale(),
    getFormatter(),
  ]);
  const { record, result } = k;
  const { chart, dasha } = result;
  const unknown = record.timeAccuracy === "UNKNOWN";
  const nf = new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN");
  const num = (n: number) => nf.format(n);
  const L: AstroLabels = {
    short: (g) => ta(`grahaShort.${g}`),
    full: (g) => ta(`grahas.${g}`),
    ascShort: ta("ascShort"),
    asc: ta("asc"),
    retro: ta("retro"),
    num,
  };
  const sign = (n: number) => ta(`signs.${n}`);
  const nak = (n: number) => ta(`nakshatras.${n}`);
  const fmtDate = (iso: string | Date) =>
    format.dateTime(new Date(iso), { dateStyle: "medium", timeZone: record.tzId });

  // warnings
  const warnings: string[] = [];
  if (unknown) warnings.push(t("warnUnknown"));
  if (record.timeAccuracy === "APPROX") warnings.push(t("warnApprox"), t("dashaApprox"));
  const mu = moonUncertainty(result);
  if (mu.sign) warnings.push(t("moonUncertainSign", { a: sign(mu.sign[0]), b: sign(mu.sign[1]) }));
  if (mu.nakshatra)
    warnings.push(t("moonUncertainNak", { a: nak(mu.nakshatra[0]), b: nak(mu.nakshatra[1]) }), t("dashaUncertain"));
  if (result.tzStatus === "nonexistent") warnings.push(t("tzNonexistent"));
  if (result.tzStatus === "ambiguous") warnings.push(t("tzAmbiguous"));
  if (
    record.place &&
    record.offsetSource === "TZDB" &&
    needsHistoricIndiaWarning(record.place.country, dateOnly(record.birthDateLocal))
  )
    warnings.push(t("historicWarning"));

  const charts = (varga: "D1" | "D9") => {
    const { bySign, lagnaSign } = chartPlacements(chart, varga, unknown, L);
    const label = varga === "D1" ? (unknown ? `${t("d1")} · ${t("moonChart")}` : t("d1")) : t("d9");
    const props = { itemsBySign: bySign, lagnaSign, lagnaMarked: !unknown, label };
    return (
      <ChartPanel
        initialStyle={chartStyle}
        showDegreeToggle={varga === "D1"}
        labels={{ north: t("north"), south: t("south"), degrees: t("degrees") }}
        north={<NorthChart {...props} signLabel={num} />}
        south={<SouthChart {...props} signLabel={sign} />}
      />
    );
  };

  const current = currentPeriods(dasha.mahadashas, now);
  // Charts saved before M3 carry no Manglik result; the section is then left out.
  const manglik = chart.manglik?.find((m) => m.houses === manglikHouses);
  const latest = !record.supersededBy;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 md:px-8">
      <header className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl text-accent">{record.name}</h1>
            <p className="mt-1 text-sm text-muted">
              {t("born")}: {fmtDate(`${dateOnly(record.birthDateLocal)}T12:00:00Z`)}
              {!unknown && ` · ${timeOnly(record.birthTimeLocal)}`} · {t(`accuracy${record.timeAccuracy}`)}
            </p>
            <p className="text-sm text-muted">
              {record.place ? placeLabel(record.place, locale) : record.placeName} · {t("offsetLabel")}{" "}
              {formatOffset(record.utcOffsetSeconds)}
              {record.offsetSource === "MANUAL" && ` (${t("manualOffset")})`} · {t("version", { n: record.version })}
            </p>
          </div>
          <nav className="flex gap-2 text-sm">
            {latest && (
              <Link
                href={`/kundali/${record.id}/edit`}
                className="rounded-full border border-line px-3 py-1.5 hover:border-accent"
              >
                {t("edit")}
              </Link>
            )}
            <Link
              href={`/kundali/${record.id}/history`}
              className="rounded-full border border-line px-3 py-1.5 hover:border-accent"
            >
              {t("history")}
            </Link>
          </nav>
        </div>
        {!latest && (
          <p className="mt-3 text-sm text-accent">
            {t("olderVersion")}{" "}
            <Link href={`/kundali/${record.supersededBy!.id}`} className="underline">
              {t("viewLatest")}
            </Link>
          </p>
        )}
        {warnings.length > 0 && (
          <ul className="mt-3 space-y-1 border-t border-line pt-3 text-sm text-accent" data-testid="warnings">
            {warnings.map((w) => (
              <li key={w}>⚠ {w}</li>
            ))}
          </ul>
        )}
      </header>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <section className="card p-4" aria-label={t("d1")}>
            <h2 className="mb-2 text-xl">{t("d1")}</h2>
            {charts("D1")}
          </section>
          <section className="card p-4" aria-label={t("d9")}>
            <h2 className="mb-2 text-xl">{t("d9")}</h2>
            {charts("D9")}
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-4">
            <h2 className="mb-3 text-xl">{t("planets")}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="planet-table">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="py-1 pr-3 font-normal">{t("graha")}</th>
                    <th className="py-1 pr-3 font-normal">{t("sign")}</th>
                    <th className="py-1 pr-3 font-normal">{t("degree")}</th>
                    <th className="py-1 pr-3 font-normal">{t("nakshatra")}</th>
                    <th className="py-1 pr-3 font-normal">{t("lord")}</th>
                    {!unknown && <th className="py-1 font-normal">{t("house")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {!unknown && (
                    <tr className="border-t border-line">
                      <td className="py-1.5 pr-3">{L.asc}</td>
                      <td className="pr-3">{sign(chart.ascendant.sign)}</td>
                      <td className="pr-3 tabular-nums">{formatDms(chart.ascendant.degree_in_sign, num)}</td>
                      <td className="pr-3">
                        {nak(chart.ascendant.nakshatra)} {num(chart.ascendant.pada)}
                      </td>
                      <td className="pr-3">{L.full(chart.ascendant.nakshatra_lord)}</td>
                      <td>{num(1)}</td>
                    </tr>
                  )}
                  {chart.grahas.map((g) => (
                    <tr key={g.name} className="border-t border-line">
                      <td className="py-1.5 pr-3">
                        {L.full(g.name)}
                        {g.retrograde && g.name !== "RAHU" && g.name !== "KETU" && (
                          <span className="text-accent" title={t("retrograde")}>
                            {" "}
                            ({L.retro})
                          </span>
                        )}
                      </td>
                      <td className="pr-3">{sign(g.sign)}</td>
                      <td className="pr-3 tabular-nums">{formatDms(g.degree_in_sign, num)}</td>
                      <td className="pr-3">
                        {nak(g.nakshatra)} {num(g.pada)}
                      </td>
                      <td className="pr-3">{L.full(g.nakshatra_lord)}</td>
                      {!unknown && <td>{num(g.house)}</td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card p-4" data-testid="dasha">
            <h2 className="mb-1 text-xl">{t("dasha")}</h2>
            <p className="mb-3 text-xs text-muted">
              {t("balance", {
                years: num(Math.round(dasha.balance_years * 100) / 100),
                lord: L.full(dasha.mahadashas[0].lord),
              })}
            </p>
            {current.length > 0 && (
              <p className="mb-3 rounded-xl bg-accent/12 px-3 py-2 text-sm" data-testid="current-dasha">
                <strong className="text-accent">{t("current")}:</strong>{" "}
                {current.map((p) => L.full(p.lord)).join(" / ")} · {t("end")} {fmtDate(current[current.length - 1].end)}
              </p>
            )}
            <ul className="space-y-1 text-sm">
              {dasha.mahadashas.map((md) => (
                <li key={md.start}>
                  <details open={md === current[0]}>
                    <summary className="cursor-pointer rounded-lg px-2 py-1.5 hover:bg-accent/8">
                      <span className="font-medium">{L.full(md.lord)}</span>{" "}
                      <span className="text-muted">
                        {fmtDate(md.start)} – {fmtDate(md.end)}
                      </span>
                    </summary>
                    <ul className="ml-4 border-l border-line pl-3">
                      {(md.sub ?? []).map((ad: DashaPeriod) => (
                        <li
                          key={ad.start}
                          className={`flex justify-between gap-2 py-0.5 ${ad === current[1] ? "text-accent" : ""}`}
                        >
                          <span>
                            {L.full(md.lord)} / {L.full(ad.lord)}
                          </span>
                          <span className="text-muted tabular-nums">{fmtDate(ad.start)}</span>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {manglik && (
        <section className="card p-5" data-testid="manglik">
          <h2 className="text-xl">{tm("title")}</h2>
          <p className="mb-3 text-xs text-muted">{t("draftNote")}</p>
          <div className="grid gap-4 md:grid-cols-2">
            <ManglikSummary m={manglik} />
            <div className="space-y-2 text-sm">
              <p>{ruleText(DOSHAS.MANGLIK[manglik.severity], locale)}</p>
              {manglik.reduced && <p>{ruleText(DOSHAS.MANGLIK.REDUCED, locale)}</p>}
              <p className="text-muted">{ruleText(DOSHAS.MANGLIK.ABOUT, locale)}</p>
              <Link href="/kundali/matching#settings" className="text-accent underline">
                {tm("settingsLink")}
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="card p-5" data-testid="explanations">
        <h2 className="text-xl">{t("explanations")}</h2>
        <p className="mb-4 text-xs text-muted">{t("draftNote")}</p>
        <div className="grid gap-4 md:grid-cols-2">
          {chart.grahas.map((g) => (
            <article key={g.name} className="rounded-xl border border-line p-3">
              <h3 className="text-lg text-accent">{L.full(g.name)}</h3>
              {!unknown && (
                <p className="mt-1 text-sm">
                  <span className="text-muted">{t("inHouse", { graha: L.full(g.name), house: num(g.house) })}: </span>
                  {ruleText(PLANETS_IN_HOUSES[g.name]?.[String(g.house)], locale)}
                </p>
              )}
              <p className="mt-1 text-sm">
                <span className="text-muted">{t("inSign", { graha: L.full(g.name), sign: sign(g.sign) })}: </span>
                {ruleText(PLANETS_IN_SIGNS[g.name]?.[String(g.sign)], locale)}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
