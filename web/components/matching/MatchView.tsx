import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { ManglikSummary } from "@/components/ManglikSummary";
import { Link } from "@/i18n/navigation";
import type { MatchingResult } from "@/lib/engine-client";
import type { getMatch } from "@/lib/matching";
import { MATCHING, ruleText } from "@/lib/rules";

type Match = NonNullable<Awaited<ReturnType<typeof getMatch>>>;
type Koota = NonNullable<MatchingResult["ashtakoota"]>["kootas"][number];
type Porutham = NonNullable<MatchingResult["dashakoota"]>["poruthams"][number];
type Cancellation = MatchingResult["cancellations"][number];

export async function MatchView({ m }: { m: Match }) {
  const [t, ta, locale, format] = await Promise.all([
    getTranslations("matching"),
    getTranslations("astro"),
    getLocale(),
    getFormatter(),
  ]);
  const { result: r, groom, bride, match } = m;
  const nf = new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN");
  const num = (n: number) => nf.format(n);

  // What each koota's groom/bride value means, in words.
  const kootaValue = (id: Koota["id"], v: string | number) => {
    switch (id) {
      case "VARNA":
        return t(`varna.${v}`);
      case "VASHYA":
        return t(`vashya.${v}`);
      case "TARA":
        return t("tara", { n: num(Number(v)) });
      case "YONI":
        return t(`yoni.${v}`);
      case "GRAHA_MAITRI":
        return ta(`grahas.${v}`);
      case "GANA":
        return t(`gana.${v}`);
      case "BHAKOOT":
        return t("distance", { n: num(Number(v)) });
      case "NADI":
        return t(`nadi.${v}`);
    }
  };
  const poruthamValue = (p: Porutham, v: string | number) => {
    switch (p.id) {
      case "GANA":
        return t(`gana.${v}`);
      case "YONI":
        return t(`yoni.${v}`);
      case "RASI_ADHIPATI":
        return ta(`grahas.${v}`);
      case "VASYA":
        return ta(`signs.${v}`);
      case "RAJJU":
        return t(`rajju.${v}`);
      case "VEDHA":
        return ta(`nakshatras.${v}`);
      case "RASI":
        return t("distance", { n: num(Number(v)) });
      default:
        return num(Number(v)); // star count from the bride's nakshatra
    }
  };
  const cancelStatus = (c: Cancellation) =>
    !c.enabled ? "off" : c.effective ? "effective" : c.applies ? "conditionOnly" : "notApplicable";
  const bothManglik = r.manglik.groom.is_manglik && r.manglik.bride.is_manglik;
  const manglikMessage = !r.manglik.dosha
    ? bothManglik
      ? "manglikCancelled"
      : "manglikOk"
    : bothManglik
      ? "manglikDoshaBoth"
      : "manglikDosha";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
      <header className="card p-5">
        <h1 className="text-3xl text-accent">
          <Link href={`/kundali/${groom.id}`} className="hover:underline">
            {groom.name}
          </Link>{" "}
          ×{" "}
          <Link href={`/kundali/${bride.id}`} className="hover:underline">
            {bride.name}
          </Link>
        </h1>
        <p className="mt-1 text-sm text-muted">
          {t(r.options.system!)} · {t("computed", { date: format.dateTime(match.createdAt, { dateStyle: "medium" }) })}
        </p>
        <p className="mt-3 border-t border-line pt-3 text-sm text-accent" data-testid="draft-note">
          ⚠ {t("draft")}
        </p>
      </header>

      <section className="card p-5">
        <h2 className="mb-3 text-xl">{t("moon")}</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-1 pr-3 font-normal" />
              <th className="py-1 pr-3 font-normal">{t("sign")}</th>
              <th className="py-1 pr-3 font-normal">{t("nakshatra")}</th>
              <th className="py-1 font-normal">{t("pada")}</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["groom", groom.name, r.groom_moon],
                ["bride", bride.name, r.bride_moon],
              ] as const
            ).map(([role, name, moon]) => (
              <tr key={role} className="border-t border-line">
                <td className="py-1.5 pr-3">
                  {name} <span className="text-xs text-muted">({t(role)})</span>
                </td>
                <td className="pr-3">{ta(`signs.${moon.sign}`)}</td>
                <td className="pr-3">{ta(`nakshatras.${moon.nakshatra}`)}</td>
                <td>{num(moon.pada)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {r.ashtakoota && (
        <section className="card p-5" data-testid="ashtakoota">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl">{t("ASHTAKOOTA")}</h2>
            <p className="text-right">
              <span className="text-2xl text-accent tabular-nums" data-testid="adjusted-total">
                {t("adjustedTotal", { value: num(r.ashtakoota.adjusted_total), max: num(r.ashtakoota.max_total) })}
              </span>
              <span className="block text-sm text-muted" data-testid="raw-total">
                {t("rawTotal", { value: num(r.ashtakoota.total), max: num(r.ashtakoota.max_total) })}
              </span>
            </p>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("ASHTAKOOTA")}>
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-1 pr-3 font-normal">{t("koota")}</th>
                  <th className="py-1 pr-3 font-normal">{t("groom")}</th>
                  <th className="py-1 pr-3 font-normal">{t("bride")}</th>
                  <th className="py-1 pr-3 text-right font-normal">{t("points")}</th>
                  <th className="py-1 text-right font-normal">{t("adjusted")}</th>
                </tr>
              </thead>
              <tbody>
                {r.ashtakoota.kootas.map((k) => (
                  <tr key={k.id} className="border-t border-line align-top" data-koota={k.id}>
                    <td className="py-1.5 pr-3">
                      <span className="font-medium">{t(`kootas.${k.id}`)}</span>
                      <span className="block text-xs text-muted">{ruleText(MATCHING.KOOTAS[k.id], locale)}</span>
                    </td>
                    <td className="pr-3">{kootaValue(k.id, k.groom)}</td>
                    <td className="pr-3">{kootaValue(k.id, k.bride)}</td>
                    <td className="pr-3 text-right tabular-nums">
                      {num(k.points)} / {num(k.max_points)}
                    </td>
                    <td className="text-right tabular-nums">
                      <span className={k.cancelled_by.length ? "text-accent" : ""}>{num(k.adjusted_points)}</span>
                      {k.cancelled_by.length > 0 && (
                        <span className="block text-xs text-muted">
                          {t("cancelledBy", { rules: k.cancelled_by.map((c) => t(`cancellations.${c}`)).join("; ") })}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {r.dashakoota && (
        <section className="card p-5" data-testid="dashakoota">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl">{t("DASHAKOOTA")}</h2>
            <p className="text-right">
              <span className="text-2xl text-accent" data-testid="porutham-total">
                {t("matches", { n: num(r.dashakoota.matches), max: num(r.dashakoota.poruthams.length) })}
              </span>
              <span className="block text-sm text-muted">{t("partialCount", { n: num(r.dashakoota.partial) })}</span>
            </p>
          </div>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("DASHAKOOTA")}>
            <table className="w-full text-sm">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-1 pr-3 font-normal">{t("porutham")}</th>
                  <th className="py-1 pr-3 font-normal">{t("groom")}</th>
                  <th className="py-1 pr-3 font-normal">{t("bride")}</th>
                  <th className="py-1 text-right font-normal">{t("result")}</th>
                </tr>
              </thead>
              <tbody>
                {r.dashakoota.poruthams.map((p) => (
                  <tr key={p.id} className="border-t border-line align-top" data-porutham={p.id}>
                    <td className="py-1.5 pr-3">
                      <span className="font-medium">{t(`poruthams.${p.id}`)}</span>
                      <span className="block text-xs text-muted">{ruleText(MATCHING.PORUTHAMS[p.id], locale)}</span>
                    </td>
                    <td className="pr-3">{poruthamValue(p, p.groom)}</td>
                    <td className="pr-3">{poruthamValue(p, p.bride)}</td>
                    <td className={`text-right ${p.result === "MATCH" ? "text-accent" : "text-muted"}`}>
                      {t(`results.${p.result}`)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="card p-5" data-testid="match-manglik">
        <h2 className="mb-1 text-xl">{t("manglikTitle")}</h2>
        <p className={`mb-3 text-sm ${r.manglik.dosha ? "text-accent" : ""}`} data-testid="manglik-outcome">
          {t(manglikMessage)}
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {(
            [
              ["groom", groom.name, r.manglik.groom],
              ["bride", bride.name, r.manglik.bride],
            ] as const
          ).map(([role, name, result]) => (
            <div key={role} className="rounded-xl border border-line p-3">
              <h3 className="mb-1 text-sm text-muted">
                {name} ({t(role)})
              </h3>
              <ManglikSummary m={result} testId={`manglik-${role}`} />
            </div>
          ))}
        </div>
      </section>

      <section className="card p-5" data-testid="cancellations">
        <h2 className="mb-3 text-xl">{t("cancellationsTitle")}</h2>
        <ul className="space-y-3 text-sm">
          {r.cancellations.map((c) => (
            <li key={c.id} className="flex flex-wrap justify-between gap-2" data-cancellation={c.id}>
              <span>
                <span className="font-medium">{t(`cancellations.${c.id}`)}</span>
                <span className="block text-xs text-muted">
                  {t("source", { source: MATCHING.CANCELLATIONS[c.id].source })}
                </span>
              </span>
              <span className={c.effective ? "text-accent" : "text-muted"} data-status={cancelStatus(c)}>
                {t(`cancelStatus.${cancelStatus(c)}`)}
              </span>
            </li>
          ))}
        </ul>
        <Link href="/kundali/matching#settings" className="mt-3 inline-block text-sm text-accent underline">
          {t("settings")}
        </Link>
      </section>
    </div>
  );
}
