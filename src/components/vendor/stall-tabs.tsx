"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { VENDOR_STALLS } from "@/config/koufu";
import { cn } from "@/lib/utils";

export function StallTabs() {
  const pathname = usePathname();
  const items = [{ href: "/vendor", label: "All stalls", emoji: "🏬" }, ...VENDOR_STALLS.map((s) => ({ href: `/vendor/${s.slug}`, label: s.name, emoji: s.emoji }))];
  return (
    <nav className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-1.5">
        {items.map((it) => {
          const active = pathname === it.href;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap transition",
                  active ? "bg-foreground text-background" : "bg-card text-muted-foreground ring-1 ring-foreground/10 hover:text-foreground",
                )}
              >
                <span aria-hidden>{it.emoji}</span>
                {it.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
