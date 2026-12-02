"use client";

import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { PlaceHit } from "@/app/api/places/route";
import { buttonClass, Field, inputClass } from "@/components/auth/AuthForms";
import { PlaceSearch } from "@/components/PlaceSearch";

/** Place + date picker; a GET form, so the choice lives in the URL (?place=&date=). */
export function PanchangForm({ place: initialPlace, date }: { place: PlaceHit; date: string }) {
  const t = useTranslations("panchang");
  const locale = useLocale();
  const [place, setPlace] = useState<PlaceHit | null>(initialPlace);
  return (
    <Form action={`/${locale}/panchang`} className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <div>
        <span className="mb-1 block text-sm text-muted">{t("place")}</span>
        <PlaceSearch value={place} onChange={setPlace} />
        <input type="hidden" name="place" value={place?.geonameId ?? ""} />
      </div>
      <Field label={t("date")}>
        <input
          name="date"
          type="date"
          required
          min="1200-01-02"
          max="2399-12-30"
          defaultValue={date}
          className={inputClass}
        />
      </Field>
      <button disabled={!place} className={`${buttonClass} sm:w-auto`}>
        {t("show")}
      </button>
    </Form>
  );
}
