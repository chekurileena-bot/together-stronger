"use client";

import { useEffect, useMemo, useState } from "react";
import { ImageOff, Trash2, X, ZoomIn } from "lucide-react";
import type { BasePhotoRecord, ProfileId } from "@/lib/database/schema";
import {
  revokePhotoPreviewUrl,
  safeCreatePhotoPreviewUrl,
} from "@/lib/database/storage/image-service";
import { cn } from "@/lib/utils";

interface LocalPhotoStripProps<T extends BasePhotoRecord> {
  photos: T[];
  activeProfileId?: ProfileId;
  onDeletePhoto?: (photo: T) => void | Promise<void>;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function LocalPhotoStrip<T extends BasePhotoRecord>({
  photos,
  activeProfileId,
  onDeletePhoto,
  size = "md",
  className,
}: LocalPhotoStripProps<T>) {
  const [lightboxPhotoId, setLightboxPhotoId] = useState<string | null>(null);

  const items = useMemo(
    () =>
      photos.map((photo) => {
        const thumb = photo.thumbnailDataUrl;
        // Prefer thumbnailDataUrl in grid previews for instant offline rendering; fallback to Blob URL
        const objectUrlRes = safeCreatePhotoPreviewUrl(photo.blob, thumb);
        return {
          photo,
          thumbUrl: thumb ?? objectUrlRes.url,
          fullUrl: objectUrlRes.url,
          revokeUrl: objectUrlRes.isObjectUrl ? objectUrlRes.url : null,
        };
      }),
    [photos],
  );

  useEffect(() => {
    return () => {
      for (const item of items) {
        if (item.revokeUrl) {
          revokePhotoPreviewUrl(item.revokeUrl);
        }
      }
    };
  }, [items]);

  if (photos.length === 0) return null;

  const activeLightbox = items.find((i) => i.photo.id === lightboxPhotoId);
  const heightClass =
    size === "sm" ? "h-20" : size === "lg" ? "h-44" : "h-32";

  return (
    <>
      <div
        className={cn(
          "grid gap-2.5",
          photos.length === 1
            ? "grid-cols-1"
            : photos.length === 2
              ? "grid-cols-2"
              : "grid-cols-2 sm:grid-cols-3",
          className,
        )}
      >
        {items.map(({ photo, thumbUrl }) => {
          const canDelete =
            Boolean(onDeletePhoto) &&
            (!activeProfileId || photo.createdBy === activeProfileId);

          return (
            <div
              key={photo.id}
              className="group relative overflow-hidden rounded-2xl border border-border/60 bg-pastel-cream/65 dark:bg-muted/30"
            >
              {thumbUrl ? (
                <button
                  type="button"
                  onClick={() => setLightboxPhotoId(photo.id)}
                  className="block w-full text-left"
                  aria-label={`View ${photo.caption || photo.fileName}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={thumbUrl}
                    alt={photo.caption || photo.fileName}
                    className={cn(
                      "w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]",
                      heightClass,
                    )}
                  />
                  <span className="pointer-events-none absolute top-2 left-2 inline-flex size-6 items-center justify-center rounded-full bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                    <ZoomIn className="size-3.5" />
                  </span>
                </button>
              ) : (
                <div
                  className={cn(
                    "flex flex-col items-center justify-center gap-1 p-2 text-center text-[11px] text-muted-foreground",
                    heightClass,
                  )}
                >
                  <ImageOff className="size-4 opacity-70" />
                  <span>Photo unavailable offline</span>
                </div>
              )}

              {canDelete && onDeletePhoto ? (
                <button
                  type="button"
                  onClick={() => void onDeletePhoto(photo)}
                  aria-label={`Delete photo ${photo.fileName}`}
                  title="Delete uploaded picture"
                  className="absolute top-2 right-2 inline-flex size-7 items-center justify-center rounded-full bg-black/55 text-white transition-colors hover:bg-destructive"
                >
                  <Trash2 className="size-3.5" />
                </button>
              ) : null}

              {photo.caption ? (
                <p className="truncate bg-white/85 px-2.5 py-1 text-[11px] text-foreground dark:bg-card/85">
                  {photo.caption}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Offline Full-Resolution Lightbox */}
      {activeLightbox ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setLightboxPhotoId(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-3xl overflow-hidden rounded-3xl bg-card p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhotoId(null)}
              aria-label="Close photo preview"
              className="absolute top-5 right-5 z-10 inline-flex size-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="size-4" />
            </button>
            {activeLightbox.fullUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={activeLightbox.fullUrl}
                alt={activeLightbox.photo.caption || activeLightbox.photo.fileName}
                className="max-h-[75vh] w-auto rounded-2xl object-contain"
              />
            ) : (
              <div className="flex h-64 w-72 flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                <ImageOff className="size-6" />
                <span>Image Blob unavailable</span>
              </div>
            )}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">
                {activeLightbox.photo.caption || activeLightbox.photo.fileName}
              </span>
              <span>
                {activeLightbox.photo.width}x{activeLightbox.photo.height} ·{" "}
                {(activeLightbox.photo.compressedBytes / 1024).toFixed(0)} KB local
              </span>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
