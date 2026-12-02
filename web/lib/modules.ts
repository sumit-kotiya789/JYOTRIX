import {
  BookOpen,
  Braces,
  CalendarDays,
  House,
  Bookmark,
  HeartHandshake,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Telescope,
  Users,
} from "lucide-react";
import type { ComponentType, SVGProps } from "react";
import { KundaliIcon } from "@/components/icons";

export type Role = "USER" | "PANDIT" | "ADMIN";
type Icon = ComponentType<SVGProps<SVGSVGElement> & { strokeWidth?: number }>;

// Product modules. New module = one entry here + its route folder. No href = "Coming soon".
export const MODULES: { id: string; icon: Icon; href?: string; roles?: Role[] }[] = [
  { id: "kundali", icon: KundaliIcon, href: "/kundali" },
  { id: "panchang", icon: CalendarDays, href: "/panchang" },
  { id: "pro", icon: ScrollText, href: "/pro", roles: ["PANDIT", "ADMIN"] },
  { id: "api", icon: Braces },
  { id: "learn", icon: BookOpen },
  { id: "research", icon: Telescope },
  { id: "connect", icon: Users },
  { id: "ai", icon: Sparkles },
];

const NAV = {
  home: { href: "/", icon: House },
  kundali: { href: "/kundali", icon: KundaliIcon },
  panchang: { href: "/panchang", icon: CalendarDays },
  matching: { href: "/kundali/matching", icon: HeartHandshake },
  clients: { href: "/pro/clients", icon: Users },
  saved: { href: "/kundali/saved", icon: Bookmark },
  admin: { href: "/admin", icon: ShieldCheck },
} satisfies Record<string, { href: string; icon: Icon }>;

export type NavId = keyof typeof NAV;

export function navItems(role: Role | null) {
  const ids: NavId[] =
    role === "ADMIN"
      ? ["home", "kundali", "panchang", "clients", "admin"]
      : role === "PANDIT"
        ? ["home", "kundali", "panchang", "clients", "saved"]
        : ["home", "kundali", "panchang", "matching", "saved"];
  return ids.map((id) => ({ id, ...NAV[id] }));
}
