"use client";

import type { ReactNode } from "react";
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

export function NavList({ items, variant }: { items: NavEntry[]; variant: keyof typeof STYLES }) {
  const pathname = usePathname();
  // Longest matching prefix wins, so /kundali/matching highlights Matching, not Kundali.
  const active = items
    .filter((i) => pathname === i.href || (i.href !== "/" && pathname.startsWith(i.href + "/")))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const s = STYLES[variant];
  return (
    <ul className={s.list}>
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            aria-current={i.href === active ? "page" : undefined}
            className={`${s.link} text-muted transition-colors hover:text-fg aria-[current=page]:bg-accent/12 aria-[current=page]:text-accent`}
          >
            {i.icon}
            <span>{i.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
