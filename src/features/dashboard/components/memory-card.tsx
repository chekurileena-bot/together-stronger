"use client";

import Link from "next/link";
import { useEffect, useMemo } from "react";
import { Camera } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { SectionHeader } from "@/components/shared/section-header";
import { Card, CardContent } from "@/components/ui/card";
import {
  createPhotoPreviewUrl,
  revokePhotoPreviewUrl,
} from "@/lib/database/storage/image-service";
import type { MemoryWithThumbnail } from "../use-dashboard-data";

interface MemoryCardProps {
  memories: MemoryWithThumbnail[];
}

export function MemoryCard({ memories }: MemoryCardProps) {
  const previewEntries = useMemo(
    () =>
      memories.map((item) => ({
        ...item,
        previewUrl: item.photo ? createPhotoPreviewUrl(item.photo.blob) : null,
      })),
    [memories],
  );

  useEffect(() => {
    return () => {
      previewEntries.forEach((entry) => {
        if (entry.previewUrl) {
          revokePhotoPreviewUrl(entry.previewUrl);
        }
      });
    };
  }, [previewEntries]);

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm dark:bg-card/90">
      <CardContent className="space-y-4 p-5">
        <SectionHeader
          title="Recent Memories"
          subtitle="Saved daily memories and IndexedDB photos."
          icon={<Camera className="size-4" />}
          accentClassName="bg-pastel-pink text-[#4D2D3D]"
          action={
            <Link
              href="/memories"
              className="inline-flex h-8 items-center justify-center rounded-xl bg-pastel-pink px-3 text-xs font-semibold text-[#4D2D3D] transition-opacity hover:opacity-90"
            >
              View memories
            </Link>
          }
        />

        {previewEntries.length === 0 ? (
          <EmptyState
            icon={<Camera className="size-5" />}
            accentClassName="bg-pastel-pink text-[#4D2D3D]"
            title="No memories captured yet"
            description="Your saved daily photo memories and stories from IndexedDB will appear here."
            action={
              <Link
                href="/memories"
                className="inline-flex h-8 items-center justify-center rounded-xl border border-border bg-white px-3 text-xs font-medium text-foreground hover:bg-pastel-cream dark:bg-card"
              >
                Add Daily Memory
              </Link>
            }
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {previewEntries.map(({ memory, photo, previewUrl }) => (
              <div
                key={memory.id}
                className="overflow-hidden rounded-2xl border border-border/60 bg-pastel-cream/65 dark:bg-muted/20"
              >
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt={photo?.caption || memory.title}
                    className="h-32 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-24 items-center justify-center bg-pastel-pink/35 text-xs text-muted-foreground">
                    Text memory (no photo attached)
                  </div>
                )}
                <div className="space-y-1 p-3">
                  <p className="text-[11px] font-medium text-muted-foreground">
                    {memory.date}
                  </p>
                  <p className="truncate text-sm font-semibold text-foreground">
                    {memory.title}
                  </p>
                  <p className="line-clamp-2 text-xs text-muted-foreground">
                    {photo?.caption || memory.story}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
