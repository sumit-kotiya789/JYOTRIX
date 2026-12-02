import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { ReportView } from "@/components/pro/ReportView";
import { db } from "@/lib/db";
import { parsePrefs } from "@/lib/matching";
import { getChartWorkspace, isPandit } from "@/lib/pro";
import { verifyReportToken } from "@/lib/report-token";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[locale]/print/chart/[chartId]">;

// Print-styled Kundali report (spec A31). Opened by the signed-in owner (browser "Save as
// PDF" fallback) or by the PDF renderer with a short-lived signed token.
export default function PrintPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Report params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Report({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale, chartId }, sp] = await Promise.all([params, searchParams]);
  await connection(); // per request: token expiry and the report date read the clock
  const tokenUser = typeof sp.token === "string" ? verifyReportToken(sp.token, chartId) : null;
  const userId = tokenUser ?? (await requireUser(locale, `/print/chart/${chartId}`)).id;
  const [ws, owner] = await Promise.all([
    getChartWorkspace(userId, chartId),
    db.user.findUnique({
      where: { id: userId },
      select: { role: true, chartStyle: true, matchingPrefs: true, panditProfile: true },
    }),
  ]);
  if (!ws || !owner) notFound();
  return (
    <ReportView
      ws={ws}
      chartStyle={owner.chartStyle}
      manglikHouses={parsePrefs(owner.matchingPrefs).manglikHouses}
      profile={isPandit(owner.role) ? owner.panditProfile : null}
      toolbar={!tokenUser}
    />
  );
}
