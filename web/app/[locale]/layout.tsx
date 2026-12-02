import type { Metadata } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { Cinzel, Cormorant_Garamond, Inter, Noto_Sans_Devanagari, Noto_Serif_Devanagari } from "next/font/google";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";
import { AppShell } from "@/components/AppShell";
import { routing } from "@/i18n/routing";
import { DEFAULT_MODE, DEFAULT_THEME, themeCss, themeInitScript } from "@/lib/themes";
import "../globals.css";

const cinzel = Cinzel({ subsets: ["latin"], weight: "500", variable: "--font-cinzel" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-cormorant" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// Devanagari files load only when Devanagari glyphs appear (unicode-range), so no preload.
const devaSans = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--font-deva-sans", preload: false });
const devaSerif = Noto_Serif_Devanagari({ subsets: ["devanagari"], variable: "--font-deva-serif", preload: false });
const fonts = [cinzel, cormorant, inter, devaSans, devaSerif].map((f) => f.variable).join(" ");

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  const name = t("brand.name");
  return {
    title: { default: `${name} — ${t("brand.tagline")}`, template: `%s · ${name}` },
    description: t("meta.description"),
  };
}

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await rootLocale();
  if (!hasLocale(routing.locales, locale)) notFound();
  const { auth, kundali, astro, panchang: p } = await getMessages();
  // Client components only get what they use (PanchangForm: place, date, show).
  const panchang = { place: p.place, date: p.date, show: p.show };
  return (
    <html lang={locale} data-theme={DEFAULT_THEME} data-mode={DEFAULT_MODE} className={fonts} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <style dangerouslySetInnerHTML={{ __html: themeCss }} />
      </head>
      <body className="font-sans antialiased">
        <NextIntlClientProvider messages={{ auth, kundali, astro, panchang }}>
          <AppShell>{children}</AppShell>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
