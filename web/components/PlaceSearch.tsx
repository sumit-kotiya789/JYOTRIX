"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useRef, useState } from "react";
import type { PlaceHit } from "@/app/api/places/route";
import { inputClass } from "@/components/auth/AuthForms";
import { placeLabel } from "@/lib/places";

/** GeoNames autocomplete (our own DB, spec A15). */
export function PlaceSearch({ value, onChange }: { value: PlaceHit | null; onChange: (p: PlaceHit | null) => void }) {
  const t = useTranslations("kundali");
  const locale = useLocale();
  const id = useId();
  const [text, setText] = useState(value ? placeLabel(value, locale) : "");
  const [hits, setHits] = useState<PlaceHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const search = (q: string) => {
    setText(q);
    onChange(null);
    clearTimeout(timer.current);
    if (q.trim().length < 2) return setHits([]);
    timer.current = setTimeout(async () => {
      const res = await fetch(`/api/places?q=${encodeURIComponent(q)}`);
      setHits(await res.json());
      setActive(0);
      setOpen(true);
    }, 200);
  };
  const choose = (p: PlaceHit) => {
    onChange(p);
    setText(placeLabel(p, locale));
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        role="combobox"
        aria-expanded={open && text.length >= 2}
        aria-controls={`${id}-list`}
        aria-activedescendant={open && hits[active] ? `${id}-${hits[active].geonameId}` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={text}
        placeholder={t("placeHint")}
        className={inputClass}
        onChange={(e) => search(e.target.value)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open || hits.length === 0) return;
          if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, hits.length - 1));
          else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
          else if (e.key === "Enter") choose(hits[active]);
          else if (e.key === "Escape") setOpen(false);
          else return;
          e.preventDefault();
        }}
      />
      {open && text.length >= 2 && (
        <ul id={`${id}-list`} role="listbox" className="card absolute z-20 mt-1 max-h-72 w-full overflow-auto p-1">
          {hits.length === 0 && <li className="px-3 py-2 text-sm text-muted">{t("placeNone")}</li>}
          {hits.map((p, i) => (
            <li
              key={p.geonameId}
              id={`${id}-${p.geonameId}`}
              role="option"
              aria-selected={i === active}
              className="cursor-pointer rounded-lg px-3 py-2 text-sm aria-selected:bg-accent/15"
              onMouseDown={(e) => {
                e.preventDefault();
                choose(p);
              }}
              onMouseEnter={() => setActive(i)}
            >
              {placeLabel(p, locale)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
