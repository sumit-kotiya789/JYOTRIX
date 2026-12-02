import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { saveDefaultPlace } from "@/app/[locale]/actions";
import { Loading } from "@/components/Loading";
import { PanchangForm } from "@/components/panchang/PanchangForm";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import type { PanchangResult } from "@/lib/engine-client";
import { DEFAULT_PLACE_ID, isIsoDate, localDate, panchangFor, tithiKey } from "@/lib/panchang";
import { placeLabel } from "@/lib/places";
import { getSession } from "@/lib/session";

type Props = PageProps<"/[locale]/panchang">;

export default function PanchangPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<Loading />}>
      <Panchang searchParams={searchParams} />
    </Suspense>
  );
}

const shiftDay = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

async function Panchang({ searchParams }: Pick<Props, "searchParams">) {
  const [sp, session, t, locale] = await Promise.all([
    searchParams,
    getSession(),
    getTranslations("panchang"),
    getLocale(),
  ]);
  const user = session
    ? await db.user.findUnique({ where: { id: session.user.id }, select: { defaultPlaceId: true } })
    : null;
  const requested = Number(sp.place);
  const placeId = Number.isInteger(requested) && requested > 0 ? requested : (user?.defaultPlaceId ?? DEFAULT_PLACE_ID);
  const place =
    (await db.place.findUnique({ where: { geonameId: placeId } })) ??
    (await db.place.findUniqueOrThrow({ where: { geonameId: DEFAULT_PLACE_ID } }));
  const date = isIsoDate(sp.date) ? sp.date : localDate(new Date().toISOString(), place.tzId);

  let result: PanchangResult | null = null;
  let error: "noSunrise" | "engineError" | null = null;
  try {
    const p = await panchangFor(place.lat, place.lon, place.tzId, date);
    if (p === "noSunrise") error = p;
    else result = p;
  } catch {
    error = "engineError";
  }

  const hit = {
    geonameId: place.geonameId,
    name: place.name,
    nameHi: place.nameHi,
    admin1: place.admin1,
    admin1Hi: place.admin1Hi,
    country: place.country,
    tzId: place.tzId,
  };
  const dayLink = (days: number) => `/panchang?place=${place.geonameId}&date=${shiftDay(date, days)}`;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8">
      <h1 className="text-3xl text-accent">{t("title")}</h1>
      <div className="card space-y-3 p-5">
        <PanchangForm key={`${place.geonameId}-${date}`} place={hit} date={date} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={dayLink(-1)} className="rounded-full border border-line px-3 py-1.5 hover:border-accent">
            ← {t("prevDay")}
          </Link>
          <Link href={dayLink(1)} className="rounded-full border border-line px-3 py-1.5 hover:border-accent">
            {t("nextDay")} →
          </Link>
          {session &&
            (user?.defaultPlaceId === place.geonameId ? (
              <span className="text-muted">✓ {t("isDefault")}</span>
            ) : (
              <form action={saveDefaultPlace.bind(null, locale)}>
                <input type="hidden" name="place" value={place.geonameId} />
                <input type="hidden" name="date" value={date} />
                <button className="rounded-full border border-line px-3 py-1.5 hover:border-accent">
                  {t("saveDefault")}
                </button>
              </form>
            ))}
        </div>
      </div>
      {error && (
        <p role="alert" className="card p-5 text-accent">
          {t(error)}
        </p>
      )}
      {result && <PanchangDay p={result} tzId={place.tzId} date={date} placeName={placeLabel(place, locale)} />}
    </div>
  );
}

async function PanchangDay({
  p,
  tzId,
  date,
  placeName,
}: {
  p: PanchangResult;
  tzId: string;
  date: string;
  placeName: string;
}) {
  const [t, ta, format] = await Promise.all([getTranslations("panchang"), getTranslations("astro"), getFormatter()]);
  // Times on another local date (after midnight) also show the weekday.
  const time = (iso: string | null | undefined) => {
    if (!iso) return t("none");
    const sameDay = localDate(iso, tzId) === date;
    return format.dateTime(new Date(iso), {
      timeZone: tzId,
      hour: "2-digit",
      minute: "2-digit",
      ...(sameDay ? {} : { weekday: "short" }),
    });
  };
  const range = (i: { start: string; end: string }) => `${time(i.start)} – ${time(i.end)}`;
  const tithi = (n: number) => {
    const k = tithiKey(n);
    return `${t(`paksha.${k.paksha}`)} ${t(`tithis.${k.name}`)}`;
  };
  const elements = [
    { key: "tithi", items: p.tithi.map((s) => ({ id: s.start, label: tithi(s.number), end: s.end })) },
    {
      key: "nakshatra",
      items: p.nakshatra.map((s) => ({ id: s.start, label: ta(`nakshatras.${s.number}`), end: s.end })),
    },
    { key: "yoga", items: p.yoga.map((s) => ({ id: s.start, label: t(`yogas.${s.number}`), end: s.end })) },
    { key: "karana", items: p.karana.map((s) => ({ id: s.start, label: t(`karanas.${s.type}`), end: s.end })) },
  ];
  return (
    <div className="space-y-6">
      <header className="card p-5">
        <h2 className="text-2xl">
          {format.dateTime(new Date(`${date}T12:00:00Z`), { dateStyle: "full", timeZone: "UTC" })}
        </h2>
        <p className="text-sm text-muted">
          {placeName} · {t("vara")}: {t(`varas.${p.vara}`)}
        </p>
        <p className="mt-1 text-xs text-muted">{t("dayNote", { tz: tzId })}</p>
      </header>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="card p-5" data-testid="panchang-elements">
          <h3 className="mb-3 text-xl">{t("elements")}</h3>
          <dl className="space-y-3 text-sm">
            {elements.map((el) => (
              <div key={el.key} data-testid={`panchang-${el.key}`}>
                <dt className="text-muted">{t(el.key)}</dt>
                {el.items.map((item) => (
                  <dd key={item.id} className="flex justify-between gap-3">
                    <span className="font-medium">{item.label}</span>
                    <span className="text-muted tabular-nums">{t("until", { time: time(item.end) })}</span>
                  </dd>
                ))}
              </div>
            ))}
          </dl>
        </section>
        <div className="space-y-6">
          <section className="card p-5" data-testid="panchang-sun-moon">
            <h3 className="mb-3 text-xl">{t("sunMoon")}</h3>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              {(["sunrise", "sunset", "moonrise", "moonset"] as const).map((k) => (
                <div key={k}>
                  <dt className="text-muted">{t(k)}</dt>
                  <dd className="text-lg tabular-nums">{time(p[k])}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="card p-5" data-testid="panchang-periods">
            <h3 className="mb-3 text-xl">{t("periods")}</h3>
            <dl className="space-y-2 text-sm">
              {(
                [
                  ["rahuKaal", p.rahu_kaal],
                  ["yamaganda", p.yamaganda],
                  ["gulikaKaal", p.gulika_kaal],
                  ["abhijit", p.abhijit],
                ] as const
              ).map(([k, interval]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt>{t(k)}</dt>
                  <dd className="text-muted tabular-nums">{range(interval)}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
}
