import { useId, type SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { strokeWidth?: number };

// North Indian chart: square, diagonals, inner diamond. Lucide-compatible props.
export function KundaliIcon({ strokeWidth = 2, ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={24}
      height={24}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="1" />
      <path d="M3 3l18 18M21 3L3 21M12 3l9 9-9 9-9-9z" />
    </svg>
  );
}

// Jyotrix mark (line-art redraw of the brand logo): serif J over a compass star and ring.
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  const id = useId();
  return (
    <svg viewBox="0 0 100 100" fill="none" aria-hidden {...props}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: "color-mix(in oklab, var(--accent), white 40%)" }} />
          <stop offset="0.55" style={{ stopColor: "var(--accent)" }} />
          <stop offset="1" style={{ stopColor: "color-mix(in oklab, var(--accent), black 18%)" }} />
        </linearGradient>
      </defs>
      <g stroke={`url(#${id})`} strokeLinejoin="round">
        <circle cx="50" cy="50" r="31" strokeWidth="0.8" />
        <circle cx="50" cy="50" r="26" strokeWidth="0.5" opacity="0.7" />
        <path d="M50 19 26.5 66h47z M50 81 26.5 34h47z" strokeWidth="0.45" opacity="0.6" />
        <path d="M50 4 53 47 96 50 53 53 50 96 47 53 4 50 47 47z" strokeWidth="0.9" />
        <path
          d="M50 4 53 47 96 50 53 53 50 96 47 53 4 50 47 47z"
          strokeWidth="0.6"
          transform="translate(50 50) rotate(45) scale(.72) translate(-50 -50)"
        />
      </g>
      <g fill={`url(#${id})`}>
        <path d="M41 25h20v2.2h-5.6v34.6c0 9.6-5.6 15.4-12.8 15.4-4.6 0-7.4-2.6-7.4-5.6 0-2 1.4-3.4 3.2-3.4 1.7 0 2.9 1.2 2.9 2.9 0 1-.4 1.8-1 2.3.6.6 1.4 1 2.4 1 3.8 0 6.3-4 6.3-11.6V27.2H41z" />
        <path d="M80 15l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" opacity="0.9" />
      </g>
    </svg>
  );
}
