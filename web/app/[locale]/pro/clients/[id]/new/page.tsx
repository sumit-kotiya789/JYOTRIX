import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { KundaliForm } from "@/components/kundali/KundaliForm";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { getClient, requirePandit } from "@/lib/pro";

type Props = PageProps<"/[locale]/pro/clients/[id]/new">;

export default function NewRecordPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <NewRecord params={params} />
    </Suspense>
  );
}

async function NewRecord({ params }: Pick<Props, "params">) {
  const { locale, id } = await params;
  const user = await requirePandit(locale, `/pro/clients/${id}/new`);
  const client = await getClient(user.id, id);
  if (!client) notFound();
  const t = await getTranslations("pro");
  return (
    <div className="mx-auto max-w-2xl px-4 py-6">
      <nav className="mb-2 text-sm">
        <Link href={`/pro/clients/${client.id}`} className="text-muted hover:text-accent">
          ← {client.name}
        </Link>
      </nav>
      <h1 className="mb-4 text-3xl text-accent">{t("newRecordFor", { name: client.name })}</h1>
      <div className="card p-5">
        <KundaliForm
          clientId={client.id}
          initial={{ name: client.name, date: "", time: "", timeAccuracy: "EXACT", place: null, offset: "" }}
        />
      </div>
    </div>
  );
}
