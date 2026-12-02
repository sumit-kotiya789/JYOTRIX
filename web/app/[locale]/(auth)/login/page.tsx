import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { AuthCard, LoginForm } from "@/components/auth/AuthForms";

export default async function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("signIn")}>
      <Suspense>
        <Form searchParams={searchParams} notice={t("passwordChanged")} />
      </Suspense>
    </AuthCard>
  );
}

async function Form({
  searchParams,
  notice,
}: {
  searchParams: PageProps<"/[locale]/login">["searchParams"];
  notice: string;
}) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? sp.next : "/kundali";
  return <LoginForm next={next} notice={sp.reset ? notice : undefined} />;
}
