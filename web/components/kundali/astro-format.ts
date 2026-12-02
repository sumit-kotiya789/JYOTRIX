import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import type { AstroLabels } from "@/lib/kundali-view";

/** Locale-aware labels and number/date formatting shared by Kundali views and reports. */
export async function astroFormat(tzId: string) {
  const [ta, locale, format] = await Promise.all([getTranslations("astro"), getLocale(), getFormatter()]);
  const nf = new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN");
  const num = (n: number) => nf.format(n);
  const L: AstroLabels = {
    short: (g) => ta(`grahaShort.${g}`),
    full: (g) => ta(`grahas.${g}`),
    ascShort: ta("ascShort"),
    asc: ta("asc"),
    retro: ta("retro"),
    num,
  };
  return {
    ta,
    locale,
    num,
    L,
    sign: (n: number) => ta(`signs.${n}`),
    nak: (n: number) => ta(`nakshatras.${n}`),
    fmtDate: (iso: string | Date) => format.dateTime(new Date(iso), { dateStyle: "medium", timeZone: tzId }),
    fixed: (n: number, digits: number) =>
      new Intl.NumberFormat(locale === "hi" ? "hi-IN-u-nu-deva" : "en-IN", {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(n),
  };
}
