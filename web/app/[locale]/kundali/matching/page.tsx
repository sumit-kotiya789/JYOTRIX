import { getFormatter, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { matchAction, saveMatchingPrefs } from "@/app/[locale]/actions";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import type { MatchingResult } from "@/lib/engine-client";
import { listKundalis } from "@/lib/kundali";
import {
  CANCELLATION_IDS,
  getPrefs,
  listMatches,
  MANGLIK_HOUSES,
  matchScore,
  ruleEnabled,
  SYSTEMS,
} from "@/lib/matching";
import { MATCHING, ruleText } from "@/lib/rules";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[locale]/kundali/matching">;

export default function MatchingPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Matching params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const chip =
  "flex cursor-pointer items-center gap-2 rounded-full border border-muted/60 px-3 py-1.5 text-sm has-checked:border-accent has-checked:bg-accent/12";

async function Matching({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const user = await requireUser(locale, "/kundali/matching");
  const [kundalis, prefs, matches, t, format] = await Promise.all([
    listKundalis(user.id),
    getPrefs(user.id),
    listMatches(user.id),
    getTranslations("matching"),
    getFormatter(),
  ]);
  const pick = (v: unknown) => (typeof v === "string" && kundalis.some((k) => k.id === v) ? v : "");
  const selected = { groom: pick(sp.groom), bride: pick(sp.bride) };
  const error = sp.error === "pick" || sp.error === "engine" ? sp.error : null;
  const newLink = (role: "groom" | "bride") => {
    const other = selected[role === "groom" ? "bride" : "groom"];
    return `/kundali?for=${role}${other ? `&other=${other}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8">
      <h1 className="text-3xl text-accent">{t("title")}</h1>

      <section className="card p-5">
        {kundalis.length < 2 && (
          <p className="mb-4 text-sm text-muted">
            {t("needTwo")}{" "}
            <Link href={newLink(selected.groom ? "bride" : "groom")} className="text-accent underline">
              {t("createOne")}
            </Link>
          </p>
        )}
        {/* keyed: a kept-alive (<Activity>) form must remount to pick up new preselections */}
        <form
          key={`${selected.groom}-${selected.bride}`}
          action={matchAction.bind(null, locale)}
          className="space-y-4"
          data-testid="match-form"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {(["groom", "bride"] as const).map((role) => (
              <div key={role}>
                <label className="block">
                  <span className="mb-1 block text-sm text-muted">{t(role)}</span>
                  <select name={role} required defaultValue={selected[role]} className={inputClass}>
                    <option value="" disabled>
                      {t("choose")}
                    </option>
                    {kundalis.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.name} · {format.dateTime(k.birthDateLocal, { dateStyle: "medium", timeZone: "UTC" })}
                      </option>
                    ))}
                  </select>
                </label>
                <Link href={newLink(role)} className="mt-1 inline-block text-sm text-accent underline">
                  + {t("newKundali")}
                </Link>
              </div>
            ))}
          </div>
          <fieldset>
            <legend className="mb-1 text-sm text-muted">{t("system")}</legend>
            <div className="flex flex-wrap gap-2">
              {SYSTEMS.map((s) => (
                <label key={s} className={chip}>
                  <input
                    type="radio"
                    name="system"
                    value={s}
                    defaultChecked={prefs.system === s}
                    className="accent-[var(--accent)]"
                  />
                  {t(s)}
                </label>
              ))}
            </div>
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-accent">
              {t(`errors.${error}`)}
            </p>
          )}
          <button disabled={kundalis.length < 2} className={`${buttonClass} sm:w-auto sm:px-8`}>
            {t("submit")}
          </button>
        </form>
      </section>

      <details id="settings" className="card p-5" open={sp.saved === "1"}>
        <summary className="cursor-pointer text-xl">{t("settings")}</summary>
        {sp.saved === "1" && (
          <p role="status" className="mt-2 text-sm text-accent">
            {t("settingsSaved")}
          </p>
        )}
        <form action={saveMatchingPrefs.bind(null, locale)} className="mt-4 space-y-5" data-testid="settings-form">
          <fieldset>
            <legend className="mb-1 text-sm text-muted">{t("defaultSystem")}</legend>
            <div className="flex flex-wrap gap-2">
              {SYSTEMS.map((s) => (
                <label key={s} className={chip}>
                  <input
                    type="radio"
                    name="system"
                    value={s}
                    defaultChecked={prefs.system === s}
                    className="accent-[var(--accent)]"
                  />
                  {t(s)}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-1 text-sm text-muted">{t("manglikHouses")}</legend>
            <div className="flex flex-wrap gap-2">
              {MANGLIK_HOUSES.map((h) => (
                <label key={h} className={chip}>
                  <input
                    type="radio"
                    name="manglikHouses"
                    value={h}
                    defaultChecked={prefs.manglikHouses === h}
                    className="accent-[var(--accent)]"
                  />
                  {t(h)}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm text-muted">{t("cancellationsTitle")}</legend>
            <ul className="space-y-3">
              {CANCELLATION_IDS.map((id) => {
                const rule = MATCHING.CANCELLATIONS[id];
                return (
                  <li key={id}>
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        name={`cancel.${id}`}
                        defaultChecked={ruleEnabled(prefs, id)}
                        className="mt-1 accent-[var(--accent)]"
                      />
                      <span className="text-sm">
                        <span className="font-medium">{t(`cancellations.${id}`)}</span>
                        <span className="block text-muted">{ruleText(rule, locale)}</span>
                        <span className="block text-xs text-muted">{t("source", { source: rule.source })}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
          <p className="text-xs text-muted">{t("draft")}</p>
          <button className={`${buttonClass} sm:w-auto sm:px-8`}>{t("saveSettings")}</button>
        </form>
      </details>

      <section className="card p-5">
        <h2 className="mb-3 text-xl">{t("recent")}</h2>
        {matches.length === 0 ? (
          <p className="text-sm text-muted">{t("none")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="match-list">
            {matches.map((m) => {
              const r = m.resultJson as unknown as MatchingResult;
              const score = matchScore(r);
              return (
                <li key={m.id}>
                  <Link
                    href={`/kundali/matching/${m.id}`}
                    className="flex justify-between gap-3 py-2 hover:text-accent"
                  >
                    <span>
                      {m.chartA.birthRecord.name} × {m.chartB.birthRecord.name}
                      <span className="ml-2 text-xs text-muted">{t(r.options.system)}</span>
                    </span>
                    <span className="tabular-nums text-muted">
                      {score.value} / {score.max}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
