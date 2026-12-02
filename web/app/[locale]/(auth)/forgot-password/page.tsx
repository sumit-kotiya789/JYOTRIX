import { getTranslations } from "next-intl/server";
import { AuthCard, ForgotForm } from "@/components/auth/AuthForms";

export default async function ForgotPage() {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("resetTitle")}>
      <ForgotForm />
    </AuthCard>
  );
}
