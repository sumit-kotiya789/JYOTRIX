import { LogoMark } from "./icons";

const Dot = () => (
  <span
    aria-hidden
    className="inline-block size-[0.45em] rounded-full border border-accent bg-[linear-gradient(90deg,var(--accent)_50%,transparent_50%)]"
  />
);

// "JYOTRIX" is the logo and stays Latin in every locale; the tagline is localized.
export function Wordmark({ size, tagline, latin }: { size: "lg" | "sm"; tagline?: string; latin: boolean }) {
  const lg = size === "lg";
  return (
    <div className={lg ? "flex flex-col items-center" : "flex items-center gap-2"}>
      <LogoMark className={lg ? "size-36 md:size-44" : "size-9"} />
      <div className={lg ? "mt-3 text-center" : ""}>
        <p
          className={`flex items-center justify-center gap-[0.6em] font-brand text-accent ${lg ? "text-4xl md:text-5xl" : "text-lg"}`}
        >
          {lg && <Dot />}
          <span className="tracking-[0.18em]">JYOTRIX</span>
          {lg && <Dot />}
        </p>
        {tagline && (
          <p className={`mt-2 text-muted ${latin ? "text-xs tracking-[0.3em] uppercase" : "text-base"}`}>{tagline}</p>
        )}
      </div>
    </div>
  );
}
