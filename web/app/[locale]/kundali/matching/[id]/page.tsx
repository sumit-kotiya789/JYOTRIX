import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/Loading";
import { MatchView } from "@/components/matching/MatchView";
import { getMatch } from "@/lib/matching";
import { requireUser } from "@/lib/session";

type Props = PageProps<"/[locale]/kundali/matching/[id]">;

export default function MatchPage({ params }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Match params={params} />
    </Suspense>
  );
}

async function Match({ params }: Pick<Props, "params">) {
  const { locale, id } = await params;
  const user = await requireUser(locale, `/kundali/matching/${id}`);
  const m = await getMatch(user.id, id);
  if (!m) notFound();
  return <MatchView m={m} />;
}
