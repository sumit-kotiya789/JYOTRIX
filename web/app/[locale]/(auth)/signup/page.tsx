import { getTranslations } from "next-intl/server";
import { AuthCard, SignupForm } from "@/components/auth/AuthForms";

export default async function SignupPage() {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("signUp")}>
      <SignupForm />
    </AuthCard>
  );
}
