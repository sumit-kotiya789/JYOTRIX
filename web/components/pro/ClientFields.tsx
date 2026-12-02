import type { getTranslations } from "next-intl/server";
import { inputClass } from "@/components/auth/AuthForms";

type T = Awaited<ReturnType<typeof getTranslations<"pro">>>;

export function ClientFields({
  t,
  values,
}: {
  t: T;
  values?: { name: string; phone: string | null; email: string | null };
}) {
  return (
    <>
      <label className="block">
        <span className="mb-1 block text-sm text-muted">{t("name")}</span>
        <input name="name" required maxLength={100} defaultValue={values?.name} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-muted">{t("phone")}</span>
        <input name="phone" type="tel" maxLength={30} defaultValue={values?.phone ?? ""} className={inputClass} />
      </label>
      <label className="block">
        <span className="mb-1 block text-sm text-muted">{t("email")}</span>
        <input name="email" type="email" maxLength={200} defaultValue={values?.email ?? ""} className={inputClass} />
      </label>
    </>
  );
}
