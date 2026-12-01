import { getLocale, getTranslations } from "next-intl/server";
import { Wordmark } from "@/components/Wordmark";
import { Link } from "@/i18n/navigation";
import { MODULES, type Role } from "@/lib/modules";

export default async function Home() {
  const t = await getTranslations();
  const locale = await getLocale();
  const role: Role | null = null; // M2: from session
  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">
      <section className="card px-6 py-10">
        <h1 className="sr-only">{t("brand.name")}</h1>
        <Wordmark size="lg" tagline={t("brand.tagline")} latin={locale === "en"} />
      </section>

      <h2 className="mt-8 mb-4 text-2xl text-accent">{t("home.modules")}</h2>
      <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4">
        {MODULES.map((m) => {
          const allowed = !m.roles || (role !== null && m.roles.includes(role));
          const status = !m.href ? t("status.soon") : !allowed ? t("status.invite") : null;
          const body = (
            <>
              <m.icon className="size-7 text-accent" strokeWidth={1.25} />
              <h3 className="mt-3 text-lg leading-snug">{t(`modules.${m.id}.name`)}</h3>
              <p className="mt-1 text-sm text-muted">{t(`modules.${m.id}.desc`)}</p>
              {status && <p className="mt-3 text-xs text-accent">{status}</p>}
            </>
          );
          return (
            <li key={m.id} data-module={m.id} data-active={!status}>
              {status ? (
                <div className="card h-full p-4 opacity-85">{body}</div>
              ) : (
                <Link href={m.href!} className="card block h-full p-4 transition-colors hover:border-accent">
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
