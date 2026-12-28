"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Bell,
  Calendar,
  CheckCheck,
  HeartHandshake,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  getCalendarLocalDateIso,
} from "@/features/calendar/logic";
import { syncLocalNotifications } from "@/features/notifications/logic";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { useThemeMode } from "@/hooks/use-theme-mode";
import { getDatabase } from "@/lib/database/db";
import { profilesRepository } from "@/lib/database/repositories/profiles.repository";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type { ProfileId, ProfileRecord } from "@/lib/database/schema";
import {
  createDefaultNotificationPreferences,
  setActiveLocalProfile,
} from "@/lib/storage/local-storage";
import { cn } from "@/lib/utils";
import { OfflineStatusBanner } from "./offline-status-banner";

interface TopNavbarProps {
  onOpenMobileMenu: () => void;
  selectedDate?: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
}

function formatReadableDate(dateStr?: string): string {
  if (!dateStr) return "Today";
  const target = new Date(`${dateStr}T12:00:00`);
  return target.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

function getInitials(name: string, fallback: string): string {
  const trimmed = name.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, 2).toUpperCase();
}

export function TopNavbar({
  onOpenMobileMenu,
  selectedDate,
  searchQuery,
  onSearchChange,
}: TopNavbarProps) {
  const settings = useLocalSettings();
  const { theme, toggleTheme } = useThemeMode();
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: profiles } = useLiveQuery<ProfileRecord[]>(
    () => profilesRepository.listProfiles(),
    [],
    [],
  );

  const { data: rawNotifications } = useLiveQuery(
    () => tasksRepository.notifications.list(settings.activeProfileId),
    [settings.activeProfileId],
    [],
  );

  const notifications = rawNotifications
    .filter(
      (n) =>
        n.targetProfileId === "both" ||
        n.targetProfileId === settings.activeProfileId,
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  useEffect(() => {
    const prefs =
      settings.notificationPreferences ?? createDefaultNotificationPreferences();
    if (!prefs.enabled) return;
    const db = getDatabase();
    void syncLocalNotifications(db, {
      todayIso: getCalendarLocalDateIso(),
      viewerProfileId: settings.activeProfileId,
      preferences: prefs,
      dailyFocusGoalMinutes: settings.dailyFocusGoalMinutes,
    }).catch(() => {
      // Ignore transient startup timing
    });
  }, [
    settings.activeProfileId,
    settings.dailyFocusGoalMinutes,
    settings.notificationPreferences,
  ]);

  const femaleProfile = profiles.find((p) => p.id === "female");
  const maleProfile = profiles.find((p) => p.id === "male");
  const femaleName =
    femaleProfile?.displayName ?? settings.profiles.female.displayName;
  const maleName =
    maleProfile?.displayName ?? settings.profiles.male.displayName;

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleSwitchProfile(id: ProfileId) {
    setActiveLocalProfile(id);
    await profilesRepository.switchActiveProfile(id);
  }

  async function handleMarkAllRead() {
    const unread = notifications.filter((n) => !n.read);
    await Promise.all(
      unread.map((item) =>
        tasksRepository.notifications.update(
          item.id,
          { read: true },
          settings.activeProfileId,
        ),
      ),
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-pastel-cream/85 px-3 py-2.5 backdrop-blur-md sm:px-6 dark:bg-background/85">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
        {/* Left: mobile menu + brand + date */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className="inline-flex size-9 items-center justify-center rounded-2xl border border-border bg-white/85 text-foreground shadow-xs lg:hidden dark:bg-card"
          >
            <Menu className="size-4" />
          </button>

          <Link href="/" className="flex items-center gap-2 lg:hidden">
            <span className="inline-flex size-8 items-center justify-center rounded-xl bg-pastel-lavender text-[#3B3054]">
              <HeartHandshake className="size-4" />
            </span>
            <span className="font-heading text-sm font-semibold text-foreground sm:text-base">
              Together Stronger
            </span>
          </Link>

          <div className="hidden items-center gap-2 rounded-2xl border border-border/70 bg-white/80 px-3 py-1.5 text-xs font-medium text-foreground shadow-xs sm:inline-flex dark:bg-card">
            <Calendar className="size-3.5 text-primary" />
            <span suppressHydrationWarning>{formatReadableDate(selectedDate)}</span>
          </div>

          <div className="hidden xl:block">
            <OfflineStatusBanner />
          </div>
        </div>

        {/* Center/Right: Search + Controls + Profile Switcher */}
        <div className="flex flex-1 items-center justify-end gap-2 sm:flex-initial">
          {onSearchChange ? (
            <div className="relative hidden w-48 md:block lg:w-60">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                value={searchQuery ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search tasks, habits, notes..."
                aria-label="Search planner"
                className="h-9 rounded-2xl border-border/80 bg-white/85 pr-7 pl-8 text-xs dark:bg-card"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => onSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Notifications */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Notifications"
              aria-expanded={notifOpen}
              className="relative inline-flex size-9 items-center justify-center rounded-2xl border border-border/80 bg-white/85 text-foreground shadow-xs transition-colors hover:bg-pastel-lavender/40 dark:bg-card"
            >
              <Bell className="size-4" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-pastel-pink px-1 text-[10px] font-bold text-[#4D2D3D]">
                  {unreadCount}
                </span>
              ) : null}
            </button>

            {notifOpen ? (
              <div
                role="region"
                aria-label="Notifications panel"
                className="absolute right-0 mt-2 w-72 rounded-3xl border border-border bg-popover p-3.5 shadow-xl sm:w-80"
              >
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold text-foreground">
                      Notifications
                    </p>
                    <Link
                      href="/settings#notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] font-medium text-muted-foreground hover:text-primary hover:underline"
                    >
                      Preferences
                    </Link>
                  </div>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                    >
                      <CheckCheck className="size-3.5" />
                      Mark all read
                    </button>
                  ) : null}
                </div>
                {notifications.length === 0 ? (
                  <p className="rounded-2xl bg-pastel-cream/70 p-3 text-center text-xs text-muted-foreground dark:bg-muted/30">
                    No notifications yet. Reminders and milestones appear here.
                  </p>
                ) : (
                  <ul className="max-h-60 space-y-2 overflow-y-auto">
                    {notifications.slice(0, 6).map((item) => (
                      <li
                        key={item.id}
                        className={cn(
                          "rounded-2xl border border-border/60 p-2.5 text-xs",
                          item.read
                            ? "bg-white/60 text-muted-foreground dark:bg-card/50"
                            : "bg-pastel-lavender/45 text-foreground",
                        )}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-semibold">{item.title}</p>
                          <Badge
                            variant="outline"
                            className="shrink-0 rounded-full text-[9px]"
                          >
                            {item.category}
                          </Badge>
                        </div>
                        <p className="mt-0.5 leading-snug">{item.message}</p>
                        {item.sourceHref ? (
                          <Link
                            href={item.sourceHref}
                            onClick={() => {
                              setNotifOpen(false);
                              if (!item.read) {
                                void tasksRepository.notifications.update(
                                  item.id,
                                  { read: true },
                                  settings.activeProfileId,
                                );
                              }
                            }}
                            className="mt-1 inline-block text-[11px] font-medium text-primary hover:underline"
                          >
                            Open {item.category} →
                          </Link>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : null}
          </div>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === "dark" ? "Switch to pastel light theme" : "Switch to soft dark theme"
            }
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            className="inline-flex size-9 items-center justify-center rounded-2xl border border-border/80 bg-white/85 text-foreground shadow-xs transition-colors hover:bg-pastel-peach/50 dark:bg-card"
          >
            {theme === "dark" ? (
              <Sun className="size-4" />
            ) : (
              <Moon className="size-4" />
            )}
          </button>

          {/* Profile Switcher with Male & Female avatars */}
          <div
            role="group"
            aria-label="Local profile switcher"
            className="flex items-center gap-1 rounded-2xl border border-border/80 bg-white/85 p-1 shadow-xs dark:bg-card"
          >
            <button
              type="button"
              onClick={() => void handleSwitchProfile("female")}
              aria-pressed={settings.activeProfileId === "female"}
              title={`Switch to ${femaleName} (Female local profile)`}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium transition-all",
                settings.activeProfileId === "female"
                  ? "bg-pastel-pink text-[#4D2D3D] shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-[#4D2D3D]">
                {getInitials(femaleName, "F")}
              </span>
              <span className="hidden max-w-20 truncate sm:inline">
                {femaleName}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void handleSwitchProfile("male")}
              aria-pressed={settings.activeProfileId === "male"}
              title={`Switch to ${maleName} (Male local profile)`}
              className={cn(
                "flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium transition-all",
                settings.activeProfileId === "male"
                  ? "bg-pastel-blue text-[#263F59] shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <span className="inline-flex size-5 items-center justify-center rounded-full bg-white/90 text-[10px] font-bold text-[#263F59]">
                {getInitials(maleName, "M")}
              </span>
              <span className="hidden max-w-20 truncate sm:inline">
                {maleName}
              </span>
            </button>
          </div>

          {/* Settings shortcut */}
          <Link
            href="/settings"
            aria-label="Open settings"
            title="Storage, Backups & Settings"
            className="inline-flex size-9 items-center justify-center rounded-2xl border border-border/80 bg-white/85 text-foreground shadow-xs transition-colors hover:bg-pastel-mint/60 dark:bg-card"
          >
            <Settings className="size-4" />
          </Link>
        </div>
      </div>

      {/* Mobile search bar when search is active on dashboard */}
      {onSearchChange ? (
        <div className="relative mt-2 md:hidden">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={searchQuery ?? ""}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tasks, habits, goals, notes..."
            aria-label="Search planner"
            className="h-9 w-full rounded-2xl border-border/80 bg-white/85 pr-8 pl-8 text-xs dark:bg-card"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Clear search"
              className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground"
            >
              <X className="size-3.5" />
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="mt-1.5 flex items-center justify-between gap-2 sm:hidden">
        <Badge
          variant="outline"
          className="rounded-full border-border/70 bg-white/75 text-[11px] dark:bg-card"
        >
          <Calendar className="mr-1 size-3" />
          {formatReadableDate(selectedDate)}
        </Badge>
        <OfflineStatusBanner />
      </div>
    </header>
  );
}
