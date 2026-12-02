import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { renderPdf } from "@/lib/pdf";
import { isPandit } from "@/lib/pro";
import { signReportToken } from "@/lib/report-token";

// PDF Kundali report for a Pandit's chart (spec A31): headless Chromium prints the report
// page, which it opens with a short-lived signed token instead of the user's cookies.
export async function GET(req: Request, { params }: RouteContext<"/api/pro/reports/[chartId]">) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session || !isPandit(session.user.role)) return new Response("not found", { status: 404 });
  const { chartId } = await params;
  const chart = await db.chart.findFirst({
    where: { id: chartId, birthRecord: { ownerUserId: session.user.id } },
    select: { id: true, birthRecord: { select: { name: true } } },
  });
  if (!chart) return new Response("not found", { status: 404 });

  const locale = new URL(req.url).searchParams.get("locale") === "hi" ? "hi" : "en";
  const token = signReportToken(chart.id, session.user.id);
  const base = process.env.INTERNAL_BASE_URL ?? new URL(req.url).origin;
  let pdf: Uint8Array;
  try {
    pdf = await renderPdf(`${base}/${locale}/print/chart/${chart.id}?token=${encodeURIComponent(token)}`, {
      footer: `Jyotrix · ${chart.birthRecord.name}`,
    });
  } catch (e) {
    console.error("pdf report failed", e);
    return new Response("PDF generation failed", { status: 503 });
  }

  const ascii = chart.birthRecord.name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "") || "kundali";
  const name = `${ascii}-kundali-${locale}.pdf`;
  const utf8 = encodeURIComponent(`${chart.birthRecord.name}-kundali-${locale}.pdf`);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${name}"; filename*=UTF-8''${utf8}`,
      "cache-control": "no-store",
    },
  });
}
