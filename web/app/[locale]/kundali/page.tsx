import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KundaliForm } from "@/components/kundali/KundaliForm";
import { Loading } from "@/components/Loading";
import { requireUser } from "@/lib/session";

export default function NewKundaliPage({ params }: PageProps<"/[locale]/kundali">) {
  return (
    <Suspense fallback={<Loading />}>
      <NewKundali params={params} />
    </Suspense>
  );
}

async function NewKundali({ params }: { params: PageProps<"/[locale]/kundali">["params"] }) {
  const { locale } = await params;
  await requireUser(locale, "/kundali");
  const t = await getTranslations("kundali");
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <h1 className="mb-4 text-3xl text-accent">{t("newTitle")}</h1>
      <div className="card p-5">
        <KundaliForm />
      </div>
    </div>
  );
}
