import { getLocale, getTranslations } from "next-intl/server";
import type { ManglikResult } from "@/lib/engine-client";

const HOUSE_SETS = { STANDARD: [1, 2, 4, 7, 8, 12], NARROW: [1, 4, 7, 8, 12] };

/** One person's Manglik result (spec A27): severity, each reference, Mars dignity. */
export async function ManglikSummary({ m, testId }: { m: ManglikResult; testId?: string }) {
  const [t, locale] = await Promise.all([getTranslations("manglik"), getLocale()]);
  const nf = new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN");
  const hasLagna = m.references.some((r) => r.reference === "LAGNA");
  return (
    <div data-testid={testId} data-severity={m.severity}>
      <p className={`font-medium ${m.severity === "NONE" ? "" : "text-accent"}`}>
        {t(`severity.${m.severity}`)}
        {m.reduced && (
          <span className="text-sm font-normal text-muted">
            {" "}
            ({t("reduced", { raw: t(`severity.${m.raw_severity}`) })})
          </span>
        )}
      </p>
      <p className="text-xs text-muted">
        {t("houses", { houses: HOUSE_SETS[m.houses].map((h) => nf.format(h)).join(", ") })}
      </p>
      <ul className="mt-2 space-y-0.5 text-sm">
        {m.references.map((r) => (
          <li key={r.reference} className="flex justify-between gap-3">
            <span>
              {t(`reference.${r.reference}`)}: {t("marsIn", { house: nf.format(r.house) })}
            </span>
            <span className={r.dosha ? "text-accent" : "text-muted"}>{r.dosha ? t("dosha") : t("clear")}</span>
          </li>
        ))}
      </ul>
      {m.mars_dignity && <p className="mt-1 text-xs text-muted">{t(`dignity.${m.mars_dignity}`)}</p>}
      {!hasLagna && <p className="mt-1 text-xs text-muted">{t("noLagna")}</p>}
    </div>
  );
}
