"use client";

import Link from "next/link";
import { Heart, Sun } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import type { DailyQuoteRecord, ProfileId } from "@/lib/database/schema";
import { cn } from "@/lib/utils";

interface MotivationCardProps {
  quote: DailyQuoteRecord | null;
  activeProfileId: ProfileId;
}

export function MotivationCard({
  quote,
  activeProfileId,
}: MotivationCardProps) {
  async function handleToggleFavorite() {
    if (!quote) return;
    await bibleRepository.dailyQuotes.update(
      quote.id,
      { isFavorite: !quote.isFavorite },
      activeProfileId,
    );
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-gradient-to-br from-pastel-peach/55 via-white/90 to-pastel-cream shadow-[var(--shadow-card)] backdrop-blur-sm dark:from-card dark:to-muted/25">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Daily Motivation"
          subtitle="Encouragement saved in your local collection."
          icon={<Sun className="size-4" />}
          accentClassName="bg-pastel-peach text-[#543824]"
          action={
            quote ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void handleToggleFavorite()}
                aria-pressed={quote.isFavorite}
                aria-label={
                  quote.isFavorite
                    ? "Remove quote from favourites"
                    : "Mark quote as favourite"
                }
                className={cn(
                  "h-8 rounded-xl text-xs",
                  quote.isFavorite
                    ? "border-pastel-pink bg-pastel-pink text-[#4D2D3D]"
                    : "bg-white/85",
                )}
              >
                <Heart
                  className={cn(
                    "mr-1.5 size-3.5",
                    quote.isFavorite && "fill-current",
                  )}
                />
                {quote.isFavorite ? "Favourited" : "Favourite"}
              </Button>
            ) : (
              <Link
                href="/gratitude"
                className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
              >
                Gratitude &amp; Quotes
              </Link>
            )
          }
        />

        {quote ? (
          <div className="space-y-2 rounded-2xl border border-border/60 bg-white/80 p-4 dark:bg-card/80">
            <p className="font-heading text-base leading-relaxed text-foreground">
              &ldquo;{quote.quote}&rdquo;
            </p>
            {quote.author?.trim() ? (
              <p className="text-xs font-medium text-muted-foreground">
                — {quote.author}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-dashed border-border bg-white/75 p-4 dark:bg-card/60">
            <Badge
              variant="outline"
              className="rounded-full border-border bg-pastel-cream text-[11px] text-muted-foreground"
            >
              Placeholder · No saved daily quote yet
            </Badge>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Save your favourite verified motivational quotes in IndexedDB to
              highlight and favourite them here.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
