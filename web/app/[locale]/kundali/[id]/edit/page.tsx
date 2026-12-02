import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { KundaliForm } from "@/components/kundali/KundaliForm";
import { Loading } from "@/components/Loading";
import { dateOnly, getKundali, timeOnly } from "@/lib/kundali";
import { requireUser } from "@/lib/session";
import { formatOffset } from "@/lib/tz";

type Params = PageProps<"/[locale]/kundali/[id]/edit">["params"];

export default function EditPage({ params }: PageProps<"/[locale]/kundali/[id]/edit">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: Params }) {
  const { locale, id } = await params;
  const user = await requireUser(locale, `/kundali/${id}/edit`);
  const k = await getKundali(user.id, id);
  if (!k) notFound();
  const { record } = k;
  if (record.supersededBy) redirect(`/${locale}/kundali/${record.supersededBy.id}/edit`);
  const t = await getTranslations("kundali");
  const p = record.place;
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-3xl text-accent">{t("editTitle")}</h1>
      <div className="card p-5">
        <KundaliForm
          initial={{
            name: record.name,
            date: dateOnly(record.birthDateLocal),
            time: record.timeAccuracy === "UNKNOWN" ? "" : timeOnly(record.birthTimeLocal),
            timeAccuracy: record.timeAccuracy,
            place: p && {
              geonameId: p.geonameId,
              name: p.name,
              nameHi: p.nameHi,
              admin1: p.admin1,
              admin1Hi: p.admin1Hi,
              country: p.country,
              tzId: p.tzId,
            },
            offset: record.offsetSource === "MANUAL" ? formatOffset(record.utcOffsetSeconds) : "",
            supersedesId: record.id,
          }}
        />
      </div>
    </div>
  );
}
