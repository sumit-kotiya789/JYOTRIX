import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthCard, ResetForm } from "@/components/auth/AuthForms";

export default async function ResetPage({ searchParams }: PageProps<"/[locale]/reset-password">) {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("resetTitle")}>
      <Suspense>
        <Form searchParams={searchParams} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/[locale]/reset-password">["searchParams"] }) {
  const sp = await searchParams;
  return <ResetForm token={typeof sp.token === "string" && !sp.error ? sp.token : null} />;
}
