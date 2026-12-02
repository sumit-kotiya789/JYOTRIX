"use client";

import { useState, type ReactNode } from "react";
import { savePrefs } from "@/app/[locale]/actions";

type Labels = { north: string; south: string; degrees: string };

// Both chart styles are rendered on the server; this only switches which one shows.
export function ChartPanel({
  north,
  south,
  initialStyle,
  showDegreeToggle,
  labels,
}: {
  north: ReactNode;
  south: ReactNode;
  initialStyle: "north" | "south";
  showDegreeToggle: boolean;
  labels: Labels;
}) {
  const [style, setStyle] = useState(initialStyle);
  const [degrees, setDegrees] = useState(true);
  const pick = (s: "north" | "south") => {
    setStyle(s);
    void savePrefs({ chartStyle: s });
  };
  const btn =
    "rounded-full border border-line px-3 py-1 text-xs aria-pressed:border-accent aria-pressed:bg-accent/12 aria-pressed:text-accent";
  return (
    <div data-style={style} data-deg={degrees ? "on" : "off"} className="chart-panel">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} aria-pressed={style === "north"} onClick={() => pick("north")}>
          {labels.north}
        </button>
        <button type="button" className={btn} aria-pressed={style === "south"} onClick={() => pick("south")}>
          {labels.south}
        </button>
        {showDegreeToggle && (
          <button
            type="button"
            className={`${btn} ml-auto`}
            aria-pressed={degrees}
            onClick={() => setDegrees(!degrees)}
          >
            {labels.degrees}
          </button>
        )}
      </div>
      {north}
      {south}
    </div>
  );
}
