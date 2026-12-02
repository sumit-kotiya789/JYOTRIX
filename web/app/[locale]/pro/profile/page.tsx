import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { saveProfileAction } from "@/app/[locale]/pro/actions";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";
import { Loading } from "@/components/Loading";
import { Link } from "@/i18n/navigation";
import { getPanditProfile, requirePandit } from "@/lib/pro";

type Props = PageProps<"/[locale]/pro/profile">;

export default function ProfilePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Profile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const ERRORS = ["invalid", "empty", "tooLarge", "type", "svg"] as const;

async function Profile({ params, searchParams }: Pick<Props, "params" | "searchParams">) {
  const [{ locale }, sp] = await Promise.all([params, searchParams]);
  const user = await requirePandit(locale, "/pro/profile");
  const [profile, t] = await Promise.all([getPanditProfile(user.id), getTranslations("pro")]);
  const error = ERRORS.find((e) => e === sp.error);

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-6">
      <nav className="text-sm">
        <Link href="/pro/clients" className="text-muted hover:text-accent">
          ← {t("clientsTitle")}
        </Link>
      </nav>
      <h1 className="text-3xl text-accent">{t("profileTitle")}</h1>
      <p className="text-sm text-muted">{t("profileNote")}</p>
      <section className="card p-5">
        {sp.saved === "1" && (
          <p role="status" className="mb-3 text-sm text-accent">
            {t("saved")}
          </p>
        )}
        {error && (
          <p role="alert" className="mb-3 text-sm text-accent">
            {t(`logoErrors.${error}`)}
          </p>
        )}
        <form action={saveProfileAction.bind(null, locale)} className="space-y-4" data-testid="profile-form">
          <label className="block">
            <span className="mb-1 block text-sm text-muted">{t("displayName")}</span>
            <input
              name="displayName"
              required
              maxLength={100}
              defaultValue={profile?.displayName ?? user.name}
              className={inputClass}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">{t("phone")}</span>
            <input name="phone" type="tel" maxLength={30} defaultValue={profile?.phone ?? ""} className={inputClass} />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm text-muted">{t("bio")}</span>
            <textarea name="bio" maxLength={1000} rows={3} defaultValue={profile?.bio ?? ""} className={inputClass} />
          </label>
          <div className="space-y-2">
            <span className="block text-sm text-muted">{t("logo")}</span>
            {profile?.logoKey && (
              <div className="flex items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- user upload, served by our route */}
                <img
                  src={`/api/logos/${profile.logoKey}`}
                  alt={t("logoAlt")}
                  className="h-16 max-w-48 rounded-lg bg-white object-contain p-1"
                  data-testid="logo-preview"
                />
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="removeLogo" className="accent-[var(--accent)]" />
                  {t("removeLogo")}
                </label>
              </div>
            )}
            <input
              name="logo"
              type="file"
              accept="image/png,image/jpeg,image/svg+xml"
              aria-label={t("logoUpload")}
              className="block w-full text-sm file:mr-3 file:rounded-full file:border file:border-line file:bg-transparent file:px-3 file:py-1.5 file:text-fg"
            />
            <p className="text-xs text-muted">{t("logoHint")}</p>
          </div>
          <button className={`${buttonClass} sm:w-auto sm:px-8`}>{t("save")}</button>
        </form>
      </section>
    </div>
  );
}
