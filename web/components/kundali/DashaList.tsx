import { getTranslations } from "next-intl/server";
import type { DashaPeriod, DashaResult } from "@/lib/engine-client";
import { currentPeriods } from "@/lib/kundali-view";
import { astroFormat } from "./astro-format";

/** Vimshottari Mahadashas with their Antardashas (current period highlighted). */
export async function DashaList({ dasha, now, tzId }: { dasha: DashaResult; now: Date; tzId: string }) {
  const [t, f] = await Promise.all([getTranslations("kundali"), astroFormat(tzId)]);
  const current = currentPeriods(dasha.mahadashas, now);
  return (
    <>
      <p className="mb-3 text-xs text-muted">
        {t("balance", {
          years: f.num(Math.round(dasha.balance_years * 100) / 100),
          lord: f.L.full(dasha.mahadashas[0].lord),
        })}
      </p>
      {current.length > 0 && (
        <p className="mb-3 rounded-xl bg-accent/12 px-3 py-2 text-sm" data-testid="current-dasha">
          <strong className="font-semibold">{t("current")}:</strong> {current.map((p) => f.L.full(p.lord)).join(" / ")}{" "}
          · {t("end")} {f.fmtDate(current[current.length - 1].end)}
        </p>
      )}
      <ul className="space-y-1 text-sm">
        {dasha.mahadashas.map((md) => (
          <li key={md.start}>
            <details open={md === current[0]}>
              <summary className="cursor-pointer rounded-lg px-2 py-1.5 hover:bg-accent/8">
                <span className="font-medium">{f.L.full(md.lord)}</span>{" "}
                <span className="text-muted">
                  {f.fmtDate(md.start)} – {f.fmtDate(md.end)}
                </span>
              </summary>
              <ul className="ml-4 border-l border-line pl-3">
                {(md.sub ?? []).map((ad: DashaPeriod) => (
                  <li
                    key={ad.start}
                    className={`flex justify-between gap-2 py-0.5 ${ad === current[1] ? "text-accent" : ""}`}
                  >
                    <span>
                      {f.L.full(md.lord)} / {f.L.full(ad.lord)}
                    </span>
                    <span className="text-muted tabular-nums">{f.fmtDate(ad.start)}</span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
