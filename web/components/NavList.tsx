"use client";

import { Suspense, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";

export type NavEntry = { href: string; label: string; icon: ReactNode };

const STYLES = {
  bottom: {
    list: "grid grid-cols-5",
    link: "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] leading-tight",
  },
  rail: {
    list: "flex flex-col gap-2",
    link: "flex w-16 flex-col items-center gap-1 rounded-xl py-2.5 text-[11px] leading-tight",
  },
  sidebar: {
    list: "flex flex-col gap-1",
    link: "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
  },
};
type Variant = keyof typeof STYLES;

function NavLink({ item, variant, active }: { item: NavEntry; variant: Variant; active: boolean }) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`${STYLES[variant].link} text-muted transition-colors hover:text-fg aria-[current=page]:bg-accent aria-[current=page]:text-bg aria-[current=page]:hover:text-bg`}
    >
      {item.icon}
      <span>{item.label}</span>
    </Link>
  );
}

// Reads the pathname, so it suspends on routes with unknown dynamic params; kept as a leaf.
function ActiveNavLink({ item, variant, hrefs }: { item: NavEntry; variant: Variant; hrefs: string[] }) {
  const pathname = usePathname();
  // Longest matching prefix wins, so /kundali/matching highlights Matching, not Kundali.
  const active = hrefs
    .filter((h) => pathname === h || (h !== "/" && pathname.startsWith(h + "/")))
    .sort((a, b) => b.length - a.length)[0];
  return <NavLink item={item} variant={variant} active={active === item.href} />;
}

export function NavList({ items, variant }: { items: NavEntry[]; variant: Variant }) {
  const hrefs = items.map((i) => i.href);
  return (
    <ul className={STYLES[variant].list}>
      {items.map((i) => (
        <li key={i.href}>
          <Suspense fallback={<NavLink item={i} variant={variant} active={false} />}>
            <ActiveNavLink item={i} variant={variant} hrefs={hrefs} />
          </Suspense>
        </li>
      ))}
    </ul>
  );
}
