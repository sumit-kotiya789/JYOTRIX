"use client";

import { useState } from "react";
import { buttonClass, inputClass } from "@/components/auth/AuthForms";

type Options = {
  presets: readonly string[];
  ayanamshas: readonly string[];
  houseSystems: readonly string[];
  nodeTypes: readonly string[];
  yearDays: readonly number[];
};
type Current = {
  preset: string;
  ayanamsha: string;
  house_system: string;
  node_type: string;
  dasha_year_days: number;
  bhava_chalit: boolean;
};
type Labels = Record<
  "preset" | "ayanamsha" | "houseSystem" | "nodeType" | "yearDays" | "bhavaChalit" | "submit" | "presetNote",
  string
> & { values: Record<string, string> };

/** Preset or custom engine config. Submitting stores a new chart snapshot (server action). */
export function ConfigSwitcher({
  action,
  options,
  current,
  labels,
}: {
  action: (form: FormData) => Promise<void>;
  options: Options;
  current: Current;
  labels: Labels;
}) {
  const [preset, setPreset] = useState(current.preset);
  const v = (x: string | number) => labels.values[String(x)] ?? String(x);
  const select = (name: string, label: string, values: readonly (string | number)[], value: string | number) => (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <select name={name} defaultValue={String(value)} className={`${inputClass} py-2 text-sm`}>
        {values.map((x) => (
          <option key={x} value={x}>
            {v(x)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <form action={action} className="space-y-3" data-testid="config-switcher">
      <fieldset>
        <legend className="mb-1 text-xs text-muted">{labels.preset}</legend>
        <div className="flex flex-wrap gap-2">
          {options.presets.map((p) => (
            <label
              key={p}
              className="flex cursor-pointer items-center gap-2 rounded-full border border-muted/60 px-3 py-1 text-sm has-checked:border-accent has-checked:bg-accent/12"
            >
              <input
                type="radio"
                name="preset"
                value={p}
                checked={preset === p}
                onChange={() => setPreset(p)}
                className="accent-[var(--accent)]"
              />
              {v(p)}
            </label>
          ))}
        </div>
      </fieldset>
      {preset === "CUSTOM" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {select("ayanamsha", labels.ayanamsha, options.ayanamshas, current.ayanamsha)}
          {select("house_system", labels.houseSystem, options.houseSystems, current.house_system)}
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              name="bhava_chalit"
              defaultChecked={current.bhava_chalit}
              className="accent-[var(--accent)]"
            />
            {labels.bhavaChalit}
          </label>
        </div>
      ) : (
        <p className="text-xs text-muted">{labels.presetNote}</p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {select("node_type", labels.nodeType, options.nodeTypes, current.node_type)}
        {select("dasha_year_days", labels.yearDays, options.yearDays, current.dasha_year_days)}
      </div>
      <button className={`${buttonClass} sm:w-auto sm:px-6`}>{labels.submit}</button>
    </form>
  );
}
