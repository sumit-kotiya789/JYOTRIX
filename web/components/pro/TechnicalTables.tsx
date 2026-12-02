import { getTranslations } from "next-intl/server";
import { astroFormat } from "@/components/kundali/astro-format";
import type { ChartResult } from "@/lib/engine-client";
import { formatDmsSec } from "@/lib/kundali-view";

const th = "py-1 pr-3 font-normal whitespace-nowrap";
const td = "py-1 pr-3 whitespace-nowrap tabular-nums";

/** Full-precision tables for Pandits (spec §5): grahas, house cusps, Bhava Chalit. */
export async function TechnicalTables({
  chart,
  unknownTime,
  tzId,
}: {
  chart: ChartResult;
  unknownTime: boolean;
  tzId: string;
}) {
  const [t, f] = await Promise.all([getTranslations("pro.tech"), astroFormat(tzId)]);
  const dms = (d: number) => formatDmsSec(d, f.num);
  const inSign = (lon: number, sign: number) => `${f.sign(sign)} ${dms(lon - (sign - 1) * 30)}`;
  const chalit = chart.bhava_chalit;
  const rows = [
    ...(unknownTime ? [] : [{ key: "ASC", name: f.L.asc, p: chart.ascendant, speed: null, lat: null, retro: false }]),
    ...chart.grahas.map((g) => ({
      key: g.name,
      name: f.L.full(g.name),
      p: g,
      speed: g.speed,
      lat: g.latitude,
      retro: g.retrograde && g.name !== "RAHU" && g.name !== "KETU",
    })),
  ];
  return (
    <div className="space-y-5">
      <p className="text-xs text-muted" data-testid="tech-config">
        {t("ayanamsha", { name: chart.config.ayanamsha ?? "", value: dms(chart.ayanamsha_value) })} ·{" "}
        {t("houses", { system: chart.houses.system_used })} · {t("nodes", { type: chart.config.node_type ?? "" })} ·{" "}
        {t("yearDays", { days: f.num(chart.config.dasha_year_days ?? 365.25) })}
      </p>
      {chart.warnings.length > 0 && (
        <ul className="text-sm text-accent">
          {chart.warnings.map((w) => (
            <li key={w}>⚠ {w}</li>
          ))}
        </ul>
      )}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("grahasTable")}>
        <table className="w-full text-sm" data-testid="tech-grahas">
          <thead className="text-left text-muted">
            <tr>
              <th className={th}>{t("graha")}</th>
              <th className={th}>{t("longitude")}</th>
              <th className={th}>{t("position")}</th>
              <th className={th}>{t("nakshatra")}</th>
              <th className={th}>{t("lord")}</th>
              <th className={th}>{t("speed")}</th>
              <th className={th}>{t("latitude")}</th>
              {!unknownTime && <th className={th}>{t("house")}</th>}
              {chalit && !unknownTime && <th className={th}>{t("bhava")}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, name, p, speed, lat, retro }) => (
              <tr key={key} className="border-t border-line" data-row={key}>
                <td className="py-1 pr-3 whitespace-nowrap">
                  {name}
                  {retro && <span className="text-accent"> ({f.L.retro})</span>}
                </td>
                <td className={td}>{dms(p.longitude)}</td>
                <td className={td}>{inSign(p.longitude, p.sign)}</td>
                <td className={td}>
                  {f.nak(p.nakshatra)} {f.num(p.pada)}
                </td>
                <td className={td}>{f.L.full(p.nakshatra_lord)}</td>
                <td className={td}>{speed === null ? "" : f.fixed(speed, 4)}</td>
                <td className={td}>{lat === null ? "" : f.fixed(lat, 4)}</td>
                {!unknownTime && <td className={td}>{f.num(p.house)}</td>}
                {chalit && !unknownTime && <td className={td}>{"bhava" in p && p.bhava ? f.num(p.bhava) : ""}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!unknownTime && (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("cuspsTable")}>
          <table className="w-full text-sm" data-testid="tech-cusps">
            <thead className="text-left text-muted">
              <tr>
                <th className={th}>{t("house")}</th>
                <th className={th}>{t("cusp", { system: chart.houses.system_used })}</th>
                {chalit && <th className={th}>{t("madhya")}</th>}
                {chalit && <th className={th}>{t("sandhi")}</th>}
              </tr>
            </thead>
            <tbody>
              {chart.houses.cusps.map((c, i) => (
                <tr key={i} className="border-t border-line">
                  <td className={td}>{f.num(i + 1)}</td>
                  <td className={td}>{inSign(c, Math.floor(c / 30) + 1)}</td>
                  {chalit && <td className={td}>{inSign(chalit.madhya[i], Math.floor(chalit.madhya[i] / 30) + 1)}</td>}
                  {chalit && <td className={td}>{inSign(chalit.sandhi[i], Math.floor(chalit.sandhi[i] / 30) + 1)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-muted">
            {t("mc")}: {inSign(chart.houses.mc, Math.floor(chart.houses.mc / 30) + 1)}
          </p>
        </div>
      )}
    </div>
  );
}
