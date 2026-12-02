import { notFound } from "next/navigation";
import { Suspense } from "react";
import { KundaliView } from "@/components/kundali/KundaliView";
import { Loading } from "@/components/Loading";
import { getKundali } from "@/lib/kundali";
import { getPrefs } from "@/lib/matching";
import { requireUser } from "@/lib/session";

type Params = PageProps<"/[locale]/kundali/[id]">["params"];

export default function KundaliPage({ params }: PageProps<"/[locale]/kundali/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <View params={params} />
    </Suspense>
  );
}

async function View({ params }: { params: Params }) {
  const { locale, id } = await params;
  const user = await requireUser(locale, `/kundali/${id}`);
  const [k, prefs] = await Promise.all([getKundali(user.id, id), getPrefs(user.id)]);
  if (!k) notFound();
  return (
    <KundaliView
      k={k}
      chartStyle={user.chartStyle === "south" ? "south" : "north"}
      now={new Date()}
      manglikHouses={prefs.manglikHouses}
    />
  );
}
