"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import type { NavItem } from "@/lib/nav";
import { isNavActive, navFor } from "@/lib/rbac";
import { useAlerts } from "@/hooks/use-live-data";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useRole } from "./role-provider";

function BarLink({
  item,
  active,
  badge,
}: {
  item: NavItem;
  active: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={item.href}
      className={cn(
        "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      <span className="relative">
        <item.icon className="size-5" strokeWidth={active ? 2.4 : 2} />
        {badge ? (
          <span className="absolute -right-2.5 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-white">
            {badge > 9 ? "9+" : badge}
          </span>
        ) : null}
      </span>
      <span className="max-w-full truncate text-[10px] font-semibold">{item.label}</span>
    </Link>
  );
}

/**
 * Mobile bottom navigation — a floating drawer-style bar with five slots.
 * The centre slot is an icon-only link for the account's Dashboard; "More"
 * opens a bottom sheet with the full role-aware navigation.
 */
export function BottomNav() {
  const pathname = usePathname();
  const { role, portal, fleetAccess, ready } = useRole();
  const { rows: alerts } = useAlerts();
  const [moreOpen, setMoreOpen] = useState(false);

  const sections = ready ? navFor(role, portal, fleetAccess) : [];
  const flat = sections.flatMap((s) => s.items);
  const pick = (href: string) => flat.find((i) => i.href === href);
  const home = flat[0];
  const activeAlerts = alerts.filter((a) => a.status === "active").length;

  /* Centre = Dashboard (every account has one now). Side slots prefer the
     tracking essentials and never duplicate the centre item. */
  const centre = pick("/dashboard") ?? home;
  const preferred = ["/tracking", "/vehicles", "/alerts"]
    .map(pick)
    .filter((i): i is NavItem => !!i && i.href !== centre?.href);
  const pool = flat.filter((i) => i.href !== centre?.href && !preferred.includes(i));
  const sides = [...preferred, ...pool].slice(0, 3);
  const [left1, left2, right1] = sides;

  if (!ready || !centre || !left1 || !left2 || !right1) return null;

  const centreActive = isNavActive(pathname, centre.href);
  const rightBadge = right1.href === "/alerts" ? activeAlerts : undefined;

  return (
    <>
      <nav aria-label="Primary" className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <div className="relative flex items-stretch rounded-[1.35rem] border border-border/60 bg-card/95 px-1.5 pb-[calc(0.4rem+env(safe-area-inset-bottom))] pt-2 shadow-float backdrop-blur-xl">
          <BarLink item={left1} active={isNavActive(pathname, left1.href)} />
          <BarLink item={left2} active={isNavActive(pathname, left2.href)} />

          {/* Centre slot — Dashboard icon only, aligned with the side icons
             and kept inside the bar (no raised button, no label). */}
          <Link
            href={centre.href}
            aria-label={centre.label}
            aria-current={centreActive ? "page" : undefined}
            className={cn(
              "flex flex-1 flex-col items-center rounded-xl pt-1.5 transition-colors",
              centreActive ? "text-primary" : "text-muted-foreground",
            )}
          >
            <centre.icon className="size-5" strokeWidth={centreActive ? 2.4 : 2} />
          </Link>

          <BarLink item={right1} active={isNavActive(pathname, right1.href)} badge={rightBadge} />
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 transition-colors",
              moreOpen ? "text-primary" : "text-muted-foreground",
            )}
          >
            <Menu className="size-5" />
            <span className="text-[10px] font-semibold">More</span>
          </button>
        </div>
      </nav>

      {/* Full navigation drawer */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          className="max-h-[75dvh] gap-0 overflow-y-auto rounded-t-3xl p-0 pb-[env(safe-area-inset-bottom)]"
        >
          <SheetTitle className="sr-only">All navigation</SheetTitle>
          <div className="mx-auto mt-2.5 h-1.5 w-10 shrink-0 rounded-full bg-muted-foreground/25" />
          <nav className="flex flex-col gap-4 p-4 pb-8">
            {sections.map((s, i) => (
              <div key={i} className="flex flex-col gap-0.5">
                {s.label && (
                  <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                    {s.label}
                  </div>
                )}
                {s.items.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                      isNavActive(pathname, item.href)
                        ? "bg-primary/10 text-primary"
                        : "text-foreground/80",
                    )}
                  >
                    <item.icon className="size-[18px] shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                ))}
              </div>
            ))}
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
