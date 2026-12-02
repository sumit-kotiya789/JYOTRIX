import { getTranslations } from "next-intl/server";
import { ChartPanel } from "@/components/charts/ChartPanel";
import { NorthChart, SouthChart } from "@/components/charts/KundaliCharts";
import type { ChartResult } from "@/lib/engine-client";
import { chartPlacements } from "@/lib/kundali-view";
import { astroFormat } from "./astro-format";

type Props = {
  chart: ChartResult;
  varga: "D1" | "D9";
  unknownTime: boolean;
  chartStyle: "north" | "south";
  tzId: string;
  /** Print: render only the chosen style, without the toggle. */
  fixed?: boolean;
};

export async function ChartBlock({ chart, varga, unknownTime, chartStyle, tzId, fixed }: Props) {
  const [t, f] = await Promise.all([getTranslations("kundali"), astroFormat(tzId)]);
  const { bySign, lagnaSign } = chartPlacements(chart, varga, unknownTime, f.L);
  const label = varga === "D1" ? (unknownTime ? `${t("d1")} · ${t("moonChart")}` : t("d1")) : t("d9");
  const props = { itemsBySign: bySign, lagnaSign, lagnaMarked: !unknownTime, label };
  const north = <NorthChart {...props} signLabel={f.num} />;
  const south = <SouthChart {...props} signLabel={f.sign} />;
  if (fixed) return chartStyle === "south" ? south : north;
  return (
    <ChartPanel
      initialStyle={chartStyle}
      showDegreeToggle={varga === "D1"}
      labels={{ north: t("north"), south: t("south"), degrees: t("degrees") }}
      north={north}
      south={south}
    />
  );
}
