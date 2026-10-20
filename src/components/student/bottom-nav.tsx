"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gift, Map, ScanLine, Sparkles, UtensilsCrossed } from "lucide-react";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/map", label: "Map", icon: Map, match: ["/map"] },
  { href: "/order", label: "Order", icon: UtensilsCrossed, match: ["/order", "/orders"] },
  { href: "/scan", label: "Scan", icon: ScanLine, match: ["/scan"], primary: true },
  { href: "/points", label: "Points", icon: Sparkles, match: ["/points"] },
  { href: "/rewards", label: "Rewards", icon: Gift, match: ["/rewards"] },
];

/**
 * Floating frosted-glass tab bar (iOS style). It overlaps the bottom of the page so content scrolls
 * behind the glass; the student layout pads <main> to keep the last item reachable.
 */
export function BottomNav() {
  const pathname = usePathname();
  const activeIndex = TABS.findIndex((t) => t.match.some((m) => pathname === m || pathname.startsWith(m + "/")));
  const showPill = activeIndex >= 0 && !TABS[activeIndex].primary;

  return (
    // Zero-height sticky anchor at the bottom of the frame; the bar hangs above it, over the page.
    <nav aria-label="Main" className="pointer-events-none sticky bottom-0 z-30 h-0">
      <ul className="glass pointer-events-auto absolute inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] grid h-16 grid-cols-5 rounded-full p-1">
        {/* Sliding highlight behind the active tab. */}
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/5)] rounded-full bg-foreground/[0.07] transition-[translate,opacity] duration-500 ease-[var(--ease-spring)]",
            !showPill && "opacity-0",
          )}
          style={{ translate: `${Math.max(activeIndex, 0) * 100}% 0` }}
        />
        {TABS.map((t) => {
          const active = TABS[activeIndex] === t;
          return (
            <li key={t.href} className="relative">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[11px] tracking-tight transition-[color,scale] duration-300 active:scale-90",
                  active ? "font-bold text-primary" : "font-medium text-muted-foreground hover:text-foreground",
                )}
              >
                {t.primary ? (
                  // Scan is the app's main action: a solid green button in the middle of the bar.
                  <span
                    className={cn(
                      "grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-[var(--shadow-raised)] transition-transform duration-500 ease-[var(--ease-spring)]",
                      active && "scale-110",
                    )}
                  >
                    <t.icon className="size-6" strokeWidth={2.5} aria-hidden />
                    <span className="sr-only">{t.label}</span>
                  </span>
                ) : (
                  <>
                    <t.icon className={cn("size-5.5", active && "fill-primary/15")} strokeWidth={active ? 2.4 : 1.9} aria-hidden />
                    {t.label}
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
