"use client";

import Link from "next/link";
import { BookmarkCheck, Heart } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { SavedVerseRecord } from "@/lib/database/schema";

interface RecentSavedVersesCardProps {
  verses: SavedVerseRecord[];
}

export function RecentSavedVersesCard({ verses }: RecentSavedVersesCardProps) {
  return (
    <Card className="rounded-3xl border border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Recently Saved Verses"
          subtitle="Favourite references & personal promises"
          icon={<BookmarkCheck className="size-4" />}
          accentClassName="bg-pastel-pink text-[#6B2532]"
          action={
            <Link
              href="/bible-promise"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-pink px-3 text-xs font-semibold text-[#6B2532] transition-opacity hover:opacity-90"
            >
              View Verses
            </Link>
          }
        />

        {verses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/75 p-4 text-xs text-muted-foreground dark:bg-card/60">
            No saved Bible verses yet. Save your favourite passages in Daily
            Bible Promise.
          </div>
        ) : (
          <div className="space-y-2.5">
            {verses.slice(0, 4).map((verse) => (
              <Link
                key={verse.id}
                href="/bible-promise"
                className="block rounded-2xl border border-border/60 bg-white/80 p-3 transition-colors hover:bg-pastel-cream/70 dark:bg-background/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge className="rounded-full bg-pastel-lavender text-[11px] text-[#3B3054]">
                    {verse.reference}
                  </Badge>
                  {verse.isFavorite !== false ? (
                    <Heart className="size-3.5 fill-[#9A3A50] text-[#9A3A50]" />
                  ) : null}
                </div>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  &ldquo;{verse.text}&rdquo;
                </p>
              </Link>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
