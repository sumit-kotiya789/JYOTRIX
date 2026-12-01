import { getTranslations } from "next-intl/server";

// Stand-in for v1 routes not built yet (Kundali/Matching/Saved: M2-M3, Panchang: M3).
export async function Placeholder({ titleKey }: { titleKey: string }) {
  const t = await getTranslations();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl text-accent">{t(titleKey)}</h1>
      <p className="card mt-4 p-6 text-muted">{t("placeholder.body")}</p>
    </div>
  );
}
