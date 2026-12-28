"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HardDrive, HeartHandshake, Users, X } from "lucide-react";
import { SIDEBAR_SECTIONS } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { NavIcon } from "./nav-icon";

const ACCENT_ACTIVE_CLASSES = {
  pink: "bg-pastel-pink text-[#4D2D3D] shadow-xs",
  lavender: "bg-pastel-lavender text-[#3B3054] shadow-xs",
  blue: "bg-pastel-blue text-[#263F59] shadow-xs",
  mint: "bg-pastel-mint text-[#244A3A] shadow-xs",
  cream: "bg-pastel-cream text-[#393746] shadow-xs border border-border/70",
  peach: "bg-pastel-peach text-[#543824] shadow-xs",
} as const;

interface SidebarNavListProps {
  onNavigate?: () => void;
}

function SidebarNavList({ onNavigate }: SidebarNavListProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary Sidebar Navigation" className="space-y-5">
      {SIDEBAR_SECTIONS.map((section) => (
        <div key={section.label} className="space-y-1.5">
          <p className="px-3 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {section.label}
          </p>
          <ul className="space-y-0.5">
            {section.items.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-2xl px-3 py-2 text-sm font-medium transition-all",
                      isActive
                        ? ACCENT_ACTIVE_CLASSES[item.accent]
                        : "text-sidebar-foreground/85 hover:bg-pastel-cream/80 hover:text-foreground dark:hover:bg-white/5",
                    )}
                  >
                    <NavIcon name={item.icon} className="size-4 shrink-0" />
                    <span className="truncate">{item.title}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

interface AppSidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AppSidebar({ mobileOpen, onCloseMobile }: AppSidebarProps) {
  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-sidebar-border/80 lg:bg-sidebar/90 lg:backdrop-blur-md">
        <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto px-3.5 py-5">
          <Link
            href="/"
            className="mb-6 flex items-center gap-2.5 rounded-2xl px-2 py-1.5 transition-opacity hover:opacity-90"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054] shadow-xs">
              <HeartHandshake className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate font-heading text-base font-semibold text-foreground">
                Together Stronger
              </p>
              <p className="text-[11px] text-muted-foreground">
                Shared Life Planner
              </p>
            </div>
          </Link>

          <div className="flex-1">
            <SidebarNavList />
          </div>

          <div className="mt-6 space-y-2 border-t border-sidebar-border/70 pt-4">
            <Link
              href="/workspace"
              className="flex items-center gap-2 rounded-2xl bg-pastel-cream/80 px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-pastel-pink/50 dark:bg-card"
            >
              <Users className="size-3.5 text-primary" />
              Switch Profiles
            </Link>
            <div className="flex items-start gap-2 rounded-2xl bg-pastel-peach/45 px-3 py-2 text-[11px] leading-snug text-[#543824] dark:bg-muted/30 dark:text-muted-foreground">
              <HardDrive className="mt-0.5 size-3.5 shrink-0" />
              <span>Local device IndexedDB storage only.</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile & tablet collapsible drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
        >
          <div
            className="fixed inset-0 bg-black/35 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-border bg-sidebar px-4 py-5 shadow-2xl">
            <div className="mb-5 flex items-center justify-between gap-2">
              <Link
                href="/"
                onClick={onCloseMobile}
                className="flex items-center gap-2.5"
              >
                <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
                  <HeartHandshake className="size-4" />
                </span>
                <span className="font-heading text-base font-semibold">
                  Together Stronger
                </span>
              </Link>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="inline-flex size-9 items-center justify-center rounded-2xl border border-border bg-white/80 text-foreground dark:bg-card"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1">
              <SidebarNavList onNavigate={onCloseMobile} />
            </div>

            <div className="mt-5 border-t border-border/70 pt-3">
              <Link
                href="/workspace"
                onClick={onCloseMobile}
                className="flex items-center gap-2 rounded-2xl bg-pastel-cream px-3 py-2 text-xs font-medium text-foreground dark:bg-card"
              >
                <Users className="size-3.5" />
                Manage Local Profiles
              </Link>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
