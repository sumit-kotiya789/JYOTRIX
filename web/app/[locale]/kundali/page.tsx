import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KundaliForm, type MatchReturn } from "@/components/kundali/KundaliForm";
import { Loading } from "@/components/Loading";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[locale]/kundali">;

export default function NewKundaliPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <NewKundali params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewKundali({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const { locale } = await params;
  const sp = await searchParams;
  await requireUser(locale, "/kundali");
  const t = await getTranslations("kundali");
  // Opened from Matching ("for=groom|bride"): return there afterwards.
  const role = sp.for === "groom" ? "groom" : sp.for === "bride" ? "bride" : null;
  const match: MatchReturn | undefined = role
    ? { role, other: typeof sp.other === "string" ? sp.other : undefined }
    : undefined;
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-3xl text-accent">{t("newTitle")}</h1>
      <div className="card p-5">
        <KundaliForm match={match} />
      </div>
    </div>
  );
}
