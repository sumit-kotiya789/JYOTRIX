"use client";

import { useLocale, useTranslations } from "next-intl";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { saveKundali } from "@/app/[locale]/actions";
import type { PlaceHit } from "@/app/api/places/route";
import { buttonClass, Field, inputClass } from "@/components/auth/AuthForms";
import { PlaceSearch } from "@/components/PlaceSearch";
import { formatOffset, localToUtc, needsHistoricIndiaWarning } from "@/lib/tz";

export type KundaliFormInitial = {
  name: string;
  date: string;
  time: string;
  timeAccuracy: "EXACT" | "APPROX" | "UNKNOWN";
  place: PlaceHit | null;
  offset: string;
  supersedesId?: string;
};

const EMPTY: KundaliFormInitial = { name: "", date: "", time: "", timeAccuracy: "EXACT", place: null, offset: "" };

/** `match`: created from the Matching page; return there with this Kundali preselected. */
export type MatchReturn = { role: "groom" | "bride"; other?: string };

export function KundaliForm({
  initial = EMPTY,
  match,
  clientId,
}: {
  initial?: KundaliFormInitial;
  match?: MatchReturn;
  clientId?: string; // Pandit: new birth record for this client
}) {
  const t = useTranslations("kundali");
  const locale = useLocale();
  const [state, action, pending] = useActionState(saveKundali.bind(null, locale), undefined);
  const [place, setPlace] = useState<PlaceHit | null>(initial.place);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [accuracy, setAccuracy] = useState(initial.timeAccuracy);
  const [offset, setOffset] = useState(initial.offset);
  const nameRef = useRef<HTMLInputElement>(null);

  const tz = useMemo(() => {
    if (!place || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
    const clock = accuracy === "UNKNOWN" || !time ? "12:00" : time;
    try {
      return localToUtc(date, clock, place.tzId);
    } catch {
      return null;
    }
  }, [place, date, time, accuracy]);

  useEffect(() => nameRef.current?.focus(), []);

  const err = state?.error;
  const errText = err ? t(`errors.${err.startsWith("invalid.") ? err.slice(8) : err}`) : null;

  return (
    <form action={action} className="space-y-4" noValidate>
      {initial.supersedesId && <input type="hidden" name="supersedesId" value={initial.supersedesId} />}
      {clientId && <input type="hidden" name="clientId" value={clientId} />}
      {match && <input type="hidden" name="matchRole" value={match.role} />}
      {match?.other && <input type="hidden" name="matchOther" value={match.other} />}
      <Field label={t("name")}>
        <input
          ref={nameRef}
          name="name"
          required
          maxLength={100}
          defaultValue={state?.fields?.name ?? initial.name}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("date")}>
          <input
            name="date"
            type="date"
            required
            min="1200-01-01"
            max="2399-12-31"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label={t("time")}>
          <input
            name="time"
            type="time"
            step={1}
            value={time}
            disabled={accuracy === "UNKNOWN"}
            onChange={(e) => setTime(e.target.value)}
            className={inputClass}
          />
        </Field>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm text-muted">{t("accuracy")}</legend>
        <div className="flex flex-wrap gap-2">
          {(["EXACT", "APPROX", "UNKNOWN"] as const).map((a) => (
            <label
              key={a}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-muted/60 px-3 py-1.5 text-sm has-checked:border-accent has-checked:bg-accent/12"
            >
              <input
                type="radio"
                name="timeAccuracy"
                value={a}
                checked={accuracy === a}
                onChange={() => setAccuracy(a)}
                className="accent-[var(--accent)]"
              />
              {t(`accuracy${a}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <span className="mb-1 block text-sm text-muted">{t("place")}</span>
        <PlaceSearch value={place} onChange={setPlace} />
        <input type="hidden" name="geonameId" value={place?.geonameId ?? ""} />
      </div>
      {tz && (
        <div className="space-y-2 rounded-xl border border-line p-3 text-sm">
          <p className="text-muted">{t("offsetAuto", { offset: formatOffset(tz.offsetSeconds) })}</p>
          {tz.status === "nonexistent" && <p className="text-accent">{t("tzNonexistent")}</p>}
          {tz.status === "ambiguous" && <p className="text-accent">{t("tzAmbiguous")}</p>}
          {needsHistoricIndiaWarning(place!.country, date) && <p className="text-accent">{t("historicWarning")}</p>}
          <Field label={t("offsetManual")}>
            <input
              name="offset"
              value={offset}
              onChange={(e) => setOffset(e.target.value)}
              placeholder="+05:30"
              pattern="[+\-]\d{1,2}:\d{2}(:\d{2})?"
              className={`${inputClass} max-w-40`}
            />
          </Field>
        </div>
      )}
      {errText && (
        <p role="alert" className="text-sm text-accent">
          {errText}
        </p>
      )}
      <button disabled={pending} className={buttonClass}>
        {pending ? t("saving") : initial.supersedesId ? t("save") : t("submit")}
      </button>
    </form>
  );
}
