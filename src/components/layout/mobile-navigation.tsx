"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MoreHorizontal } from "lucide-react";
import { MOBILE_PRIMARY_NAV } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

interface MobileNavigationProps {
  onOpenMoreMenu: () => void;
}

export function MobileNavigation({ onOpenMoreMenu }: MobileNavigationProps) {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/80 bg-pastel-cream/95 px-2 py-1.5 backdrop-blur-md lg:hidden dark:bg-background/95"
    >
      <ul className="mx-auto grid max-w-md grid-cols-5 gap-1">
        {MOBILE_PRIMARY_NAV.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-medium transition-colors",
                  isActive
                    ? "bg-pastel-pink text-[#4D2D3D] shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <NavIcon name={item.icon} className="size-4" />
                <span className="truncate">{item.title.split(" ")[0]}</span>
              </Link>
            </li>
          );
        })}

        <li>
          <button
            type="button"
            onClick={onOpenMoreMenu}
            className="flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-pastel-lavender/40 hover:text-foreground"
          >
            <MoreHorizontal className="size-4" />
            <span>More</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
