"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { journalRepository } from "@/lib/database/repositories/journal.repository";
import { mealsRepository } from "@/lib/database/repositories/meals.repository";
import { memoriesRepository } from "@/lib/database/repositories/memories.repository";
import type { BasePhotoRecord } from "@/lib/database/schema";
import {
  createPhotoPreviewUrl,
  revokePhotoPreviewUrl,
} from "@/lib/database/storage/image-service";

type PhotoBucket = "memory" | "meal" | "journal";

interface PreviewItem {
  id: string;
  bucket: PhotoBucket;
  record: BasePhotoRecord;
  previewUrl: string;
}

async function fetchAllBucketPhotos(): Promise<
  { bucket: PhotoBucket; record: BasePhotoRecord }[]
> {
  const [memories, meals, journal] = await Promise.all([
    memoriesRepository.memoryPhotos.list(),
    mealsRepository.mealPhotos.list(),
    journalRepository.journalPhotos.list(),
  ]);

  return [
    ...memories.map((record) => ({ bucket: "memory" as const, record })),
    ...meals.map((record) => ({ bucket: "meal" as const, record })),
    ...journal.map((record) => ({ bucket: "journal" as const, record })),
  ].sort((a, b) => b.record.createdAt.localeCompare(a.record.createdAt));
}

export function LocalPhotoUploader() {
  const settings = useLocalSettings();
  const inputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef<string[]>([]);

  const [bucket, setBucket] = useState<PhotoBucket>("memory");
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const reloadPhotos = useCallback(async () => {
    const rows = await fetchAllBucketPhotos();
    previewUrlsRef.current.forEach((url) => revokePhotoPreviewUrl(url));
    const next = rows.map(({ bucket: b, record }) => ({
      id: record.id,
      bucket: b,
      record,
      previewUrl: createPhotoPreviewUrl(record.blob),
    }));
    previewUrlsRef.current = next.map((item) => item.previewUrl);
    setItems(next);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetchAllBucketPhotos().then((rows) => {
      if (cancelled) return;
      previewUrlsRef.current.forEach((url) => revokePhotoPreviewUrl(url));
      const next = rows.map(({ bucket: b, record }) => ({
        id: record.id,
        bucket: b,
        record,
        previewUrl: createPhotoPreviewUrl(record.blob),
      }));
      previewUrlsRef.current = next.map((item) => item.previewUrl);
      setItems(next);
    });

    return () => {
      cancelled = true;
      previewUrlsRef.current.forEach((url) => revokePhotoPreviewUrl(url));
      previewUrlsRef.current = [];
    };
  }, []);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setFeedback(null);

    try {
      let saved: BasePhotoRecord;
      if (bucket === "memory") {
        saved = await memoriesRepository.uploadMemoryPhoto("foundation-memory", file, {
          profileId: settings.activeProfileId,
        });
      } else if (bucket === "meal") {
        saved = await mealsRepository.uploadMealPhoto("foundation-meal", file, {
          profileId: settings.activeProfileId,
        });
      } else {
        saved = await journalRepository.uploadAttachment("foundation-journal", file, {
          profileId: settings.activeProfileId,
        });
      }

      await reloadPhotos();
      setFeedback({
        type: "success",
        text: `Compressed "${saved.fileName}" (${(saved.originalBytes / 1024).toFixed(1)} KB → ${(saved.compressedBytes / 1024).toFixed(1)} KB) into ${bucket}Photos store.`,
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error ? error.message : "Could not save picture.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(item: PreviewItem) {
    setBusy(true);
    setFeedback(null);

    try {
      if (item.bucket === "memory") {
        await memoriesRepository.deleteMemoryPhoto(
          item.id,
          settings.activeProfileId,
        );
      } else if (item.bucket === "meal") {
        await mealsRepository.deleteMealPhoto(
          item.id,
          settings.activeProfileId,
        );
      } else {
        await journalRepository.deleteAttachment(
          item.id,
          settings.activeProfileId,
        );
      }

      await reloadPhotos();
      setFeedback({
        type: "success",
        text: "Picture deleted from IndexedDB.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not delete picture.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-xl">
              <ImagePlus className="size-5 text-primary" />
              IndexedDB Blob Photo Storage
            </CardTitle>
            <CardDescription>
              Stores meal photos, daily memories, and journal attachments as
              compressed <code>Blob</code> records in IndexedDB (never
              base64 in <code>localStorage</code>).
            </CardDescription>
          </div>
          <Badge className="rounded-full bg-pastel-pink text-[#4D2D3D]">
            Uploading as: {settings.profiles[settings.activeProfileId].displayName}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {feedback ? (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            className={
              feedback.type === "error"
                ? "flex items-start gap-2 rounded-2xl border border-destructive/25 bg-pastel-pink/75 p-3 text-sm text-[#6B2532]"
                : "flex items-start gap-2 rounded-2xl border border-border bg-pastel-mint/80 p-3 text-sm text-[#244A3A]"
            }
          >
            {feedback.type === "error" ? (
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          {(["memory", "meal", "journal"] as const).map((type) => (
            <Button
              key={type}
              type="button"
              size="sm"
              variant={bucket === type ? "default" : "outline"}
              onClick={() => setBucket(type)}
              className="rounded-full capitalize"
            >
              {type}
            </Button>
          ))}

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <Button
            type="button"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
            className="ml-auto rounded-2xl bg-primary text-primary-foreground hover:bg-primary/90"
          >
            {busy ? (
              <Loader2 className="mr-2 size-4 animate-spin" />
            ) : (
              <ImagePlus className="mr-2 size-4" />
            )}
            Upload &amp; compress photo
          </Button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-2xl bg-pastel-cream/85 p-4 text-center text-xs text-muted-foreground">
            No photos stored yet. Upload a JPEG, PNG, WebP, or GIF image to test
            compression, Blob storage, and profile ownership.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const isOwner =
                item.record.createdBy === settings.activeProfileId;
              const uploaderName =
                settings.profiles[item.record.createdBy].displayName;

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-border/70 bg-pastel-cream/70"
                >
                  {/* IndexedDB Blob preview URL */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.previewUrl}
                    alt={item.record.fileName}
                    className="h-36 w-full object-cover"
                  />
                  <div className="space-y-2 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-foreground">
                        {item.record.fileName}
                      </span>
                      <Badge
                        variant="secondary"
                        className="rounded-full capitalize"
                      >
                        {item.bucket}
                      </Badge>
                    </div>
                    <p className="text-muted-foreground">
                      {(item.record.compressedBytes / 1024).toFixed(1)} KB ·{" "}
                      {item.record.width}×{item.record.height} · By{" "}
                      {uploaderName}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy || !isOwner}
                      onClick={() => void handleDelete(item)}
                      className="h-8 w-full rounded-xl text-destructive hover:bg-pastel-pink/60 disabled:opacity-50"
                    >
                      <Trash2 className="mr-1.5 size-3.5" />
                      {isOwner
                        ? "Delete my picture"
                        : `Owned by ${uploaderName}`}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
