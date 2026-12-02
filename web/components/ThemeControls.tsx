"use client";

import { Contrast, Settings, X } from "lucide-react";
import { Suspense, useSyncExternalStore, type ReactNode } from "react";
import { savePrefs } from "@/app/[locale]/actions";
import { Link, usePathname } from "@/i18n/navigation";
import {
  DEFAULT_MODE,
  DEFAULT_THEME,
  MODE_COOKIE,
  PALETTES,
  THEME_COOKIE,
  THEMES,
  type Mode,
  type Theme,
} from "@/lib/themes";

const html = () => document.documentElement;
const subscribe = (cb: () => void) => {
  const o = new MutationObserver(cb);
  o.observe(html(), { attributeFilter: ["data-theme", "data-mode"] });
  return () => o.disconnect();
};
const useAttr = (name: "theme" | "mode", fallback: string) =>
  useSyncExternalStore(
    subscribe,
    () => html().dataset[name] ?? fallback,
    () => fallback,
  );

// Cookie for this browser (read before first paint) + the signed-in user's profile.
function save(name: "theme" | "mode", cookie: string, value: string) {
  html().dataset[name] = value;
  document.cookie = `${cookie}=${value}; path=/; max-age=31536000; samesite=lax`;
  void savePrefs(name === "theme" ? { theme: value as Theme } : { themeMode: value as Mode });
}

type LocaleLinkProps = { locale: "en" | "hi"; className: string; label?: string; children: ReactNode };

function LocaleLinkAt({ href, locale, className, label, children }: LocaleLinkProps & { href: string }) {
  return (
    <Link href={href} locale={locale} lang={locale} className={className} onClick={() => void savePrefs({ locale })}>
      {children}
      {/* name = visible text + description, so it contains what is on screen (WCAG 2.5.3) */}
      {label && <span className="sr-only"> ({label})</span>}
    </Link>
  );
}

// The current path is URL data: read it in a Suspense leaf; the fallback links to the home page.
function CurrentPathLocaleLink(props: LocaleLinkProps) {
  return <LocaleLinkAt href={usePathname()} {...props} />;
}

function LocaleLink(props: LocaleLinkProps) {
  return (
    <Suspense fallback={<LocaleLinkAt href="/" {...props} />}>
      <CurrentPathLocaleLink {...props} />
    </Suspense>
  );
}

type Labels = {
  open: string;
  title: string;
  theme: string;
  language: string;
  close: string;
  toggleMode: string;
  themes: Record<string, string>;
};

export function ThemeControls({
  labels,
  otherLocale,
  otherLocaleName,
}: {
  labels: Labels;
  otherLocale: "en" | "hi";
  otherLocaleName: string;
}) {
  const theme = useAttr("theme", DEFAULT_THEME);
  const mode = useAttr("mode", DEFAULT_MODE);
  const btn = "grid size-11 place-items-center rounded-full text-accent hover:bg-accent/12";
  return (
    <div className="flex items-center gap-1">
      <LocaleLink locale={otherLocale} label={otherLocaleName} className={`${btn} text-sm font-medium`}>
        {otherLocale === "hi" ? "हिं" : "EN"}
      </LocaleLink>
      <button
        type="button"
        className={btn}
        aria-label={labels.toggleMode}
        onClick={() => save("mode", MODE_COOKIE, mode === "dark" ? "light" : "dark")}
      >
        <Contrast className="size-5" strokeWidth={1.5} />
      </button>
      <button type="button" className={btn} aria-label={labels.open} popoverTarget="settings">
        <Settings className="size-5" strokeWidth={1.5} />
      </button>
      <div
        id="settings"
        popover="auto"
        role="dialog"
        aria-label={labels.title}
        className="card m-auto w-[min(92vw,24rem)] p-5 text-fg"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-xl">{labels.title}</h2>
          <button
            type="button"
            className={btn}
            aria-label={labels.close}
            popoverTarget="settings"
            popoverTargetAction="hide"
          >
            <X className="size-5" strokeWidth={1.5} />
          </button>
        </div>
        <h3 className="mt-3 text-sm text-muted">{labels.theme}</h3>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {THEMES.map((t) => {
            const p = PALETTES[t][mode === "light" ? "light" : "dark"];
            return (
              <button
                key={t}
                type="button"
                aria-pressed={theme === t}
                onClick={() => save("theme", THEME_COOKIE, t)}
                className="flex items-center gap-2 rounded-xl border border-line p-2 text-left text-sm aria-pressed:border-accent aria-pressed:bg-accent/12"
              >
                <span
                  aria-hidden
                  className="size-6 shrink-0 rounded-full border"
                  style={{ background: `linear-gradient(135deg, ${p.bg} 50%, ${p.accent} 50%)`, borderColor: p.accent }}
                />
                {labels.themes[t]}
              </button>
            );
          })}
        </div>
        <h3 className="mt-4 text-sm text-muted">{labels.language}</h3>
        <LocaleLink
          locale={otherLocale}
          className="mt-2 block rounded-xl border border-line p-2 text-center text-sm hover:border-accent"
        >
          {otherLocaleName}
        </LocaleLink>
      </div>
    </div>
  );
}
