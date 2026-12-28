"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { ArrowRight, Camera, Sparkles, Utensils } from "lucide-react";
import { SectionHeader } from "@/components/shared/section-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { MealWithPhotos } from "@/features/meals/logic";
import type { MemoryWithPhotos } from "@/features/memories/logic";
import type { MealPhotoRecord, MealRecord } from "@/lib/database/schema";
import {
  revokePhotoPreviewUrl,
  safeCreatePhotoPreviewUrl,
} from "@/lib/database/storage/image-service";

export interface DashboardMealsMemoriesSummary {
  todayMeals: MealWithPhotos[];
  recentMealPhotos: Array<{ meal: MealRecord; photo: MealPhotoRecord }>;
  recentMemories: MemoryWithPhotos[];
  latestHighlight: MemoryWithPhotos | null;
}

interface MealsMemoriesDashboardCardProps {
  data: DashboardMealsMemoriesSummary;
}

export function MealsMemoriesDashboardCard({
  data,
}: MealsMemoriesDashboardCardProps) {
  const mealThumbnails = useMemo(
    () =>
      data.recentMealPhotos.slice(0, 4).map(({ meal, photo }) => {
        const res = safeCreatePhotoPreviewUrl(photo.blob, photo.thumbnailDataUrl);
        return {
          meal,
          photo,
          thumbUrl: photo.thumbnailDataUrl ?? res.url,
          revokeUrl: res.isObjectUrl ? res.url : null,
        };
      }),
    [data.recentMealPhotos],
  );

  const highlightPhoto = useMemo(() => {
    const first = data.latestHighlight?.photos[0];
    if (!first) return null;
    const res = safeCreatePhotoPreviewUrl(first.blob, first.thumbnailDataUrl);
    return {
      url: first.thumbnailDataUrl ?? res.url,
      revokeUrl: res.isObjectUrl ? res.url : null,
      alt: first.caption || data.latestHighlight?.memory.title || "Memory",
    };
  }, [data.latestHighlight]);

  useEffect(() => {
    return () => {
      for (const t of mealThumbnails) {
        if (t.revokeUrl) revokePhotoPreviewUrl(t.revokeUrl);
      }
      if (highlightPhoto?.revokeUrl) {
        revokePhotoPreviewUrl(highlightPhoto.revokeUrl);
      }
    };
  }, [mealThumbnails, highlightPhoto]);

  return (
    <Card className="rounded-3xl border border-border/70 bg-card/90 shadow-sm">
      <CardContent className="space-y-4 p-5 sm:p-6">
        <SectionHeader
          title="Meals &amp; Memories Snapshot"
          subtitle="Today's recorded meals, meal photos, special highlights &amp; recent captions"
          icon={<Utensils className="size-4" />}
          accentClassName="bg-pastel-peach text-[#5C3A21]"
          action={
            <div className="flex flex-wrap gap-2">
              <Link
                href="/meals"
                className="inline-flex items-center gap-1 rounded-full bg-pastel-peach px-3.5 py-1.5 text-xs font-semibold text-[#5C3A21] hover:opacity-90"
              >
                View Meals
                <ArrowRight className="size-3.5" />
              </Link>
              <Link
                href="/memories"
                className="inline-flex items-center gap-1 rounded-full bg-pastel-pink px-3.5 py-1.5 text-xs font-semibold text-[#5C2941] hover:opacity-90"
              >
                View Memories
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          }
        />

        <div className="grid gap-4 lg:grid-cols-2">
          {/* Today's Meals + Recent Meal Pictures */}
          <div className="space-y-3 rounded-2xl border border-border/60 bg-pastel-cream/65 p-4 dark:bg-card/60">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Utensils className="size-3.5 text-[#5C3A21]" />
                Today&apos;s Meal Entries ({data.todayMeals.length})
              </span>
              <span className="text-[11px] text-muted-foreground">
                Simple journal (no calorie counts)
              </span>
            </div>

            {data.todayMeals.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                No meals logged for today yet. Record what you ate in the Meal
                Journal.
              </p>
            ) : (
              <div className="space-y-1.5">
                {data.todayMeals.slice(0, 4).map(({ meal }) => (
                  <div
                    key={meal.id}
                    className="flex items-center justify-between rounded-xl bg-white/80 px-3 py-2 text-xs dark:bg-muted/40"
                  >
                    <span className="truncate font-medium text-foreground">
                      {meal.title}
                    </span>
                    <Badge
                      variant="secondary"
                      className="ml-2 shrink-0 rounded-full text-[10px]"
                    >
                      {meal.category}
                      {meal.time ? ` · ${meal.time}` : ""}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            {mealThumbnails.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-medium text-muted-foreground">
                  Recent Meal Pictures
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {mealThumbnails.map((t) =>
                    t.thumbUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        key={t.photo.id}
                        src={t.thumbUrl}
                        alt={t.photo.caption || t.meal.title}
                        className="h-14 w-full rounded-xl object-cover"
                      />
                    ) : null,
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Latest Memory Highlight + Recent Captions */}
          <div className="space-y-3 rounded-2xl border border-border/60 bg-pastel-pink/35 p-4 dark:bg-card/60">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Camera className="size-3.5 text-[#5C2941]" />
                Latest Memory Highlight &amp; Captions
              </span>
              {data.latestHighlight?.memory.isSpecialMoment ? (
                <Badge className="rounded-full bg-pastel-peach text-[10px] text-[#5C3A21]">
                  <Sparkles className="mr-1 size-3" />
                  Special Moment
                </Badge>
              ) : null}
            </div>

            {!data.latestHighlight ? (
              <p className="text-xs text-muted-foreground">
                No memories saved yet. Capture a daily memory and attach photos
                to see highlights and captions here.
              </p>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-start gap-3 rounded-2xl bg-white/80 p-3 dark:bg-muted/40">
                  {highlightPhoto?.url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={highlightPhoto.url}
                      alt={highlightPhoto.alt}
                      className="size-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-0.5 text-xs">
                    <p className="text-[11px] text-muted-foreground">
                      {data.latestHighlight.memory.date.slice(0, 10)} ·{" "}
                      {data.latestHighlight.memory.category}
                    </p>
                    <p className="truncate font-semibold text-foreground">
                      {data.latestHighlight.memory.title}
                    </p>
                    <p className="line-clamp-2 text-muted-foreground">
                      {data.latestHighlight.memory.caption ||
                        data.latestHighlight.memory.story}
                    </p>
                  </div>
                </div>

                {data.recentMemories.length > 0 ? (
                  <div className="space-y-1 text-[11px] text-muted-foreground">
                    {data.recentMemories.slice(0, 3).map(({ memory, photos }) => (
                      <p key={memory.id} className="truncate">
                        <strong className="text-foreground">
                          {memory.title}:
                        </strong>{" "}
                        {memory.caption || photos[0]?.caption || memory.story}
                      </p>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
