"use client";

/** Browser "Print / Save as PDF" (fallback to the server PDF, spec A31). */
export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg"
    >
      {label}
    </button>
  );
}
