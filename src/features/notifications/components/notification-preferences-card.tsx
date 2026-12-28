"use client";

import { useState, useSyncExternalStore } from "react";
import { Bell, BellRing, CheckCircle2, Info, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { getDatabase } from "@/lib/database/db";
import {
  createDefaultNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/storage/local-storage";
import { getCalendarLocalDateIso } from "../../calendar/logic";
import { syncLocalNotifications } from "../logic";

const emptySubscribe = () => () => {};

export function NotificationPreferencesCard() {
  const settings = useLocalSettings();
  const prefs =
    settings.notificationPreferences ?? createDefaultNotificationPreferences();

  const browserPermission = useSyncExternalStore(
    emptySubscribe,
    () =>
      typeof window !== "undefined" && "Notification" in window
        ? Notification.permission
        : "unsupported",
    () => "default",
  );

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  async function handleRequestBrowserPermission() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setStatusMsg(
        "This browser does not support Web Notifications. In-app reminders still work.",
      );
      return;
    }
    try {
      const result = await Notification.requestPermission();
      if (result === "granted") {
        updateNotificationPreferences({ browserNotificationsEnabled: true });
        setStatusMsg("Browser notification permission granted.");
      } else {
        updateNotificationPreferences({ browserNotificationsEnabled: false });
        setStatusMsg(
          `Browser permission is "${result}". Using in-app notification bell fallback instead.`,
        );
      }
    } catch {
      setStatusMsg(
        "Could not request browser permission; using in-app notification bell fallback.",
      );
    }
  }

  async function handleCheckNow() {
    setChecking(true);
    setStatusMsg(null);
    try {
      const db = getDatabase();
      const inserted = await syncLocalNotifications(db, {
        todayIso: getCalendarLocalDateIso(),
        viewerProfileId: settings.activeProfileId,
        preferences: prefs,
        dailyFocusGoalMinutes: settings.dailyFocusGoalMinutes,
        ignoreTimeGate: true,
      });
      setStatusMsg(
        inserted.length > 0
          ? `Added ${inserted.length} new local ${inserted.length === 1 ? "reminder" : "reminders"} to your notification bell.`
          : "All due local reminders are already up to date (duplicates prevented).",
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Could not evaluate local reminders.",
      );
    } finally {
      setChecking(false);
    }
  }

  return (
    <section
      id="notifications"
      aria-label="Local notification preferences"
      className="rounded-3xl border border-border/80 bg-white/85 p-5 shadow-[var(--shadow-soft)] dark:bg-card/85"
    >
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-pastel-pink text-[#5D2940]">
            <Bell className="size-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-lg font-semibold text-foreground">
                Local Notifications &amp; Reminders
              </h2>
              <Badge className="rounded-full bg-pastel-cream text-[#4B3F28]">
                Local Device Only
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              Choose which reminders appear in your in-app bell and optional
              browser alerts.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCheckNow()}
          disabled={checking || !prefs.enabled}
        >
          <Sparkles className="mr-1.5 size-4" />
          {checking ? "Checking..." : "Check Reminders Now"}
        </Button>
      </div>

      {/* Explicit local-only limitation notice */}
      <div className="mb-4 flex items-start gap-2.5 rounded-2xl border border-border/70 bg-pastel-cream/75 p-3.5 text-xs text-foreground dark:bg-muted/40">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" />
        <p>
          <strong>Browser &amp; OS Limitation:</strong> Together Stronger runs
          completely locally without a cloud push server. Reminders are
          evaluated while the app is open, and optional browser alerts depend on
          browser permission and OS notification settings. In-app bell alerts
          always work as a fallback.
        </p>
      </div>

      <div className="space-y-4">
        {/* Master switches */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/70 px-4 py-3 text-sm">
            <span>
              <span className="block font-semibold text-foreground">
                Enable Local Reminders
              </span>
              <span className="text-xs text-muted-foreground">
                Master switch for all in-app &amp; browser reminders
              </span>
            </span>
            <input
              type="checkbox"
              checked={prefs.enabled}
              onChange={(e) =>
                updateNotificationPreferences({ enabled: e.target.checked })
              }
              className="size-4 accent-primary"
            />
          </label>

          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card/70 px-4 py-3 text-sm">
            <div>
              <span className="block font-semibold text-foreground">
                Browser Pop-Up Alerts
              </span>
              <span className="text-xs text-muted-foreground">
                Permission: <strong>{browserPermission}</strong>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {browserPermission !== "granted" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void handleRequestBrowserPermission()}
                >
                  <BellRing className="mr-1 size-3.5" />
                  Allow
                </Button>
              ) : (
                <input
                  type="checkbox"
                  aria-label="Enable browser pop-up notifications"
                  checked={prefs.browserNotificationsEnabled}
                  onChange={(e) =>
                    updateNotificationPreferences({
                      browserNotificationsEnabled: e.target.checked,
                    })
                  }
                  className="size-4 accent-primary"
                />
              )}
            </div>
          </div>
        </div>

        {/* Category toggles */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              { key: "tasks", label: "Task Deadlines & Overdue" },
              { key: "assignments", label: "Academic Assignments" },
              { key: "habits", label: "Daily Habits" },
              { key: "bibleReading", label: "Bible Reading" },
              { key: "prayers", label: "Prayer Reminders" },
              { key: "studyGoal", label: "Daily Focus Goal" },
              { key: "calendarEvents", label: "Personal Calendar Events" },
            ] as const
          ).map((item) => (
            <label
              key={item.key}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-border/60 bg-pastel-cream/45 px-3.5 py-2.5 text-xs font-medium text-foreground dark:bg-muted/30"
            >
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={prefs[item.key]}
                disabled={!prefs.enabled}
                onChange={(e) =>
                  updateNotificationPreferences({
                    [item.key]: e.target.checked,
                  })
                }
                className="size-4 accent-primary"
              />
            </label>
          ))}
        </div>

        {/* Reminder Times */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor="notif-habit-time" className="text-xs">
              Default Habit Reminder Time
            </Label>
            <Input
              id="notif-habit-time"
              type="time"
              value={prefs.habitReminderTime}
              disabled={!prefs.enabled || !prefs.habits}
              onChange={(e) =>
                updateNotificationPreferences({
                  habitReminderTime: e.target.value || "09:00",
                })
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="notif-bible-time" className="text-xs">
              Bible Reading Reminder Time
            </Label>
            <Input
              id="notif-bible-time"
              type="time"
              value={prefs.bibleReminderTime}
              disabled={!prefs.enabled || !prefs.bibleReading}
              onChange={(e) =>
                updateNotificationPreferences({
                  bibleReminderTime: e.target.value || "07:30",
                })
              }
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="notif-prayer-time" className="text-xs">
              Prayer Reminder Time
            </Label>
            <Input
              id="notif-prayer-time"
              type="time"
              value={prefs.prayerReminderTime}
              disabled={!prefs.enabled || !prefs.prayers}
              onChange={(e) =>
                updateNotificationPreferences({
                  prayerReminderTime: e.target.value || "20:00",
                })
              }
            />
          </div>
        </div>

        {statusMsg ? (
          <p className="flex items-center gap-2 rounded-2xl bg-pastel-mint/70 px-3.5 py-2 text-xs font-medium text-[#224737]">
            <CheckCircle2 className="size-4 shrink-0" />
            {statusMsg}
          </p>
        ) : null}
      </div>
    </section>
  );
}
