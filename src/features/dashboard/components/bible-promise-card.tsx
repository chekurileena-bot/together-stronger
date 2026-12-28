"use client";

import Link from "next/link";
import { BookOpen, Heart, Sparkles } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import { isAutomaticPromiseRecord } from "@/features/bible/promise-logic";
import type {
  BibleNoteRecord,
  ProfileId,
  SavedVerseRecord,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface BiblePromiseCardProps {
  latestVerse: SavedVerseRecord | null;
  isAutomaticPromise?: boolean;
  latestNote: BibleNoteRecord | null;
  readingsCount: number;
  readingMinutesSelectedDate: number;
  activeProfileId: ProfileId;
}

export function BiblePromiseCard({
  latestVerse,
  isAutomaticPromise,
  latestNote,
  readingsCount,
  readingMinutesSelectedDate,
  activeProfileId,
}: BiblePromiseCardProps) {
  const hasSavedPromise = Boolean(latestVerse);
  const isAuto =
    Boolean(isAutomaticPromise) || isAutomaticPromiseRecord(latestVerse);
  const isFav = !isAuto && (latestVerse ? latestVerse.isFavorite !== false : false);

  async function handleToggleFavorite() {
    if (!latestVerse) return;
    if (isAuto) {
      await bibleRepository.savedVerses.create(
        {
          reference: latestVerse.reference,
          text: latestVerse.text,
          translation: latestVerse.translation || "WEB",
          category: latestVerse.category || "Promise",
          book: latestVerse.book || "Scripture",
          date: latestVerse.date ?? new Date().toISOString().slice(0, 10),
          isPromise: true,
          isFavorite: true,
          notes: latestVerse.notes ?? "",
          assignedTo: "both",
        },
        { profileId: activeProfileId, visibility: "shared" },
      );
      return;
    }
    await bibleRepository.savedVerses.update(
      latestVerse.id,
      { isFavorite: !isFav },
      activeProfileId,
    );
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-lavender/45 via-white/90 to-pastel-cream/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:from-card dark:to-secondary/25">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Daily Bible Promise"
          subtitle="Scripture promises and daily reading reflection."
          icon={<BookOpen className="size-4" />}
          accentClassName="bg-pastel-lavender text-[#3B3054]"
          action={
            <Link
              href="/bible-promise"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-lavender px-3 text-xs font-semibold text-[#3B3054] transition-opacity hover:opacity-90"
            >
              Open Daily Promise
            </Link>
          }
        />

        {hasSavedPromise && latestVerse ? (
          <div className="space-y-2.5 rounded-2xl border border-border/60 bg-white/80 p-4 dark:bg-card/80">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                  {latestVerse.reference}
                </Badge>
                <span className="text-[11px] text-muted-foreground">
                  {latestVerse.translation}
                </span>
                {isAuto ? (
                  <Badge className="rounded-full bg-pastel-mint text-[10px] text-[#1D4E3B]">
                    <Sparkles className="mr-1 size-2.5" />
                    Today&apos;s Promise · Auto
                  </Badge>
                ) : null}
              </div>

              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => void handleToggleFavorite()}
                aria-label={
                  isAuto
                    ? "Save today's promise to favourites"
                    : isFav
                      ? "Remove promise from favourites"
                      : "Save promise to favourites"
                }
                className={cn(
                  "h-7 rounded-xl px-2 text-xs",
                  isFav ? "text-[#9A3A50]" : "text-muted-foreground",
                )}
              >
                <Heart className={cn("mr-1 size-3.5", isFav && "fill-current")} />
                {isAuto ? "Save" : isFav ? "Favourited" : "Favourite"}
              </Button>
            </div>
            <blockquote className="font-heading text-base leading-relaxed text-foreground">
              &ldquo;{latestVerse.text}&rdquo;
            </blockquote>
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-dashed border-border bg-white/75 p-4 dark:bg-card/60">
            <Badge
              variant="outline"
              className="rounded-full border-border bg-pastel-cream text-[11px] text-muted-foreground"
            >
              <Sparkles className="mr-1 size-3" />
              Placeholder · No saved verse yet
            </Badge>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Add a verified Bible promise in{" "}
              <Link
                href="/bible-promise"
                className="font-medium text-foreground underline underline-offset-4"
              >
                Bible Promise
              </Link>{" "}
              to feature your chosen scripture reference here.
            </p>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div className="rounded-2xl bg-white/75 p-3 text-xs dark:bg-card/70">
            <p className="font-semibold text-foreground">Daily Reflection</p>
            <p className="mt-1 line-clamp-2 text-muted-foreground">
              {latestNote
                ? `${latestNote.passage}: ${latestNote.content}`
                : "No Bible study reflection logged yet."}
            </p>
          </div>

          <div className="rounded-2xl bg-white/75 p-3 text-xs dark:bg-card/70">
            <p className="font-semibold text-foreground">Reading Progress</p>
            <p className="mt-1 font-mono text-foreground">
              {readingMinutesSelectedDate}m today · {readingsCount} total log(s)
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
