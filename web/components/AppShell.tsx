import { getLocale, getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { getEngineHealth } from "@/lib/engine-client";
import { navItems, type Role } from "@/lib/modules";
import { THEMES } from "@/lib/themes";
import { NavList, type NavEntry } from "./NavList";
import { ThemeControls } from "./ThemeControls";
import { Wordmark } from "./Wordmark";

// Three distinct navigation layouts; CSS shows exactly one per breakpoint:
// mobile (<768) bottom tabs, tablet (768-1279) side rail, desktop (>=1280) sidebar.
export async function AppShell({ children, role = null }: { children: ReactNode; role?: Role | null }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const latin = locale === "en";
  const items: NavEntry[] = navItems(role).map((i) => ({
    href: i.href,
    label: t(`nav.${i.id}`),
    icon: <i.icon className="size-5 shrink-0" strokeWidth={1.5} />,
  }));
  const other = locale === "en" ? "hi" : "en";
  const labels = {
    open: t("settings.open"),
    title: t("settings.title"),
    theme: t("settings.theme"),
    language: t("settings.language"),
    close: t("settings.close"),
    toggleMode: t("settings.toggleMode"),
    themes: Object.fromEntries(THEMES.map((th) => [th, t(`themes.${th}`)])),
  };

  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-card px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("a11y.skip")}
      </a>

      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-line bg-card/60 px-4 py-6 xl:flex">
        <Link href="/" aria-label={t("a11y.home")} className="px-2">
          <Wordmark size="sm" latin={latin} />
        </Link>
        <nav aria-label={t("nav.label")} className="mt-8">
          <NavList items={items} variant="sidebar" />
        </nav>
      </aside>

      <aside className="fixed inset-y-0 left-0 hidden w-20 flex-col items-center border-r border-line bg-card/60 py-4 md:flex xl:hidden">
        <nav aria-label={t("nav.label")}>
          <NavList items={items} variant="rail" />
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col pb-20 md:pb-0 md:pl-20 xl:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-bg/85 px-3 backdrop-blur md:px-6">
          <Link href="/" aria-label={t("a11y.home")} className="xl:invisible">
            <Wordmark size="sm" latin={latin} />
          </Link>
          <ThemeControls labels={labels} otherLocale={other} otherLocaleName={t("settings.switchLanguage")} />
        </header>
        <main id="main" className="flex-1">
          {children}
        </main>
        <footer className="px-4 py-6 text-center text-xs text-muted">
          {t("footer.engine")}: jyotrix-engine{" "}
          <Suspense fallback={null}>
            <EngineVersion offline={t("footer.offline")} />
          </Suspense>{" "}
          ·{" "}
          <a className="underline hover:text-accent" href={process.env.NEXT_PUBLIC_ENGINE_SOURCE_URL ?? "#"}>
            {t("footer.source")}
          </a>
        </footer>
      </div>

      <nav
        aria-label={t("nav.label")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-card/95 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        <NavList items={items} variant="bottom" />
      </nav>
    </>
  );
}

async function EngineVersion({ offline }: { offline: string }) {
  const h = await getEngineHealth();
  return <span>{h ? `v${h.engine_version}${h.status === "ok" ? "" : " ⚠"}` : `(${offline})`}</span>;
}
