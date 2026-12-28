"use client";

import Link from "next/link";
import {
  BookHeart,
  Check,
  CheckCircle2,
  Flame,
  HeartHandshake,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { DailyPrayerTrackerStats } from "@/features/prayers/logic";
import { prayersRepository } from "@/lib/database/repositories/prayers.repository";
import type {
  PrayerJournalEntryRecord,
  PrayerRequestRecord,
  ProfileId,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface PrayerCardProps {
  recent: PrayerRequestRecord[];
  recentlyAnswered: PrayerRequestRecord[];
  recentJournal: PrayerJournalEntryRecord[];
  pendingCount: number;
  answeredCount: number;
  trackerStats: DailyPrayerTrackerStats;
  selectedDate: string;
  activeProfileId: ProfileId;
}

export function PrayerCard({
  recent,
  recentlyAnswered,
  recentJournal,
  pendingCount,
  answeredCount,
  trackerStats,
  selectedDate,
  activeProfileId,
}: PrayerCardProps) {
  async function handleMarkAnswered(prayerId: string) {
    await prayersRepository.addPrayerUpdate(
      prayerId,
      "Marked answered from dashboard.",
      true,
      selectedDate || new Date().toISOString().slice(0, 10),
      activeProfileId,
    );
  }

  async function handleToggleDailyPrayer() {
    await prayersRepository.setDailyPrayerLog(
      selectedDate || new Date().toISOString().slice(0, 10),
      !trackerStats.completedOnSelectedDate,
      {
        profileId: activeProfileId,
        scopeKey: "daily",
      },
    );
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Prayer Requests & Tracker"
          subtitle="Daily prayer check-in, requests, testimonies & journal."
          icon={<HeartHandshake className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
          action={
            <Link
              href="/prayers"
              className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
            >
              Open Prayers
            </Link>
          }
        />

        {/* Today's Prayer Tracker + Daily Progress */}
        <div className="space-y-2 rounded-2xl border border-border/60 bg-pastel-lavender/35 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#3B3054]">
              <span>Today&apos;s Prayer Tracker</span>
              <Badge className="rounded-full bg-pastel-pink/80 text-[11px] text-[#6B2532]">
                <Flame className="mr-1 size-3" />
                {trackerStats.currentStreak}d streak
              </Badge>
            </div>

            <Button
              type="button"
              size="sm"
              onClick={() => void handleToggleDailyPrayer()}
              className={cn(
                "h-7 rounded-xl px-2.5 text-[11px] font-semibold",
                trackerStats.completedOnSelectedDate
                  ? "bg-pastel-mint text-[#1D4E3B] hover:bg-pastel-mint/90"
                  : "bg-white text-[#3B3054] hover:bg-white/90",
              )}
            >
              {trackerStats.completedOnSelectedDate ? (
                <>
                  <RotateCcw className="mr-1 size-3" />
                  Prayed Today
                </>
              ) : (
                <>
                  <Check className="mr-1 size-3" />
                  Mark Prayed
                </>
              )}
            </Button>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-muted-foreground">
              <span>
                Weekly progress: {trackerStats.weeklyCompleted}/
                {trackerStats.weeklyTotal} days ({trackerStats.weeklyPercent}%)
              </span>
              <span>Monthly: {trackerStats.monthlyPercent}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
              <div
                className="h-full rounded-full bg-pastel-mint transition-all"
                style={{ width: `${trackerStats.weeklyPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Active & Answered Counts */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-pastel-peach/55 p-3 text-center">
            <p className="text-[11px] text-[#543824]">Active prayers</p>
            <p className="font-mono text-lg font-semibold text-[#543824]">
              {pendingCount}
            </p>
          </div>
          <div className="rounded-2xl bg-pastel-mint/70 p-3 text-center">
            <p className="text-[11px] text-[#244A3A]">Answered prayers</p>
            <p className="font-mono text-lg font-semibold text-[#244A3A]">
              {answeredCount}
            </p>
          </div>
        </div>

        {/* Recent Active Prayer Requests */}
        {recent.length === 0 &&
        recentlyAnswered.length === 0 &&
        recentJournal.length === 0 ? (
          <EmptyState
            icon={<HeartHandshake className="size-5" />}
            accentClassName="bg-pastel-lavender text-[#3B3054]"
            title="No prayer requests yet"
            description="Shared and personal prayer requests will appear here with pending and answered tracking."
            action={
              <Link
                href="/prayers"
                className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-lavender px-3.5 text-xs font-semibold text-[#3B3054] hover:opacity-90"
              >
                Open Prayer Requests
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {recent.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Recent Requests
                </p>
                <ul className="space-y-2">
                  {recent.slice(0, 3).map((prayer) => (
                    <li
                      key={prayer.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border/60 bg-pastel-cream/65 p-3 dark:bg-muted/20"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {prayer.title}
                        </p>
                        <p className="truncate text-[11px] text-muted-foreground">
                          {prayer.category} · {prayer.details}
                        </p>
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleMarkAnswered(prayer.id)}
                        className="h-7 shrink-0 rounded-xl text-[11px]"
                      >
                        Mark answered
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {recentlyAnswered.length > 0 ? (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#244A3A]">
                  <Sparkles className="size-3" />
                  Recently Answered
                </p>
                <ul className="space-y-1.5">
                  {recentlyAnswered.slice(0, 2).map((ap) => (
                    <li
                      key={ap.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-pastel-mint/45 px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-[#1D4E3B]">
                        {ap.title}
                      </span>
                      <Badge className="shrink-0 rounded-full bg-pastel-mint text-[10px] text-[#1D4E3B]">
                        <CheckCircle2 className="mr-1 size-2.5" />
                        Answered
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {recentJournal.length > 0 ? (
              <div className="space-y-1.5">
                <p className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-[#6B2532]">
                  <BookHeart className="size-3" />
                  Recent Prayer Journal
                </p>
                <ul className="space-y-1.5">
                  {recentJournal.slice(0, 2).map((entry) => (
                    <li
                      key={entry.id}
                      className="rounded-2xl bg-pastel-pink/35 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-foreground">
                          {entry.title}
                        </span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {entry.date}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                        {entry.content}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
