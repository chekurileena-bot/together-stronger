import type {
  BasePhotoRecord,
  ProfileId,
  RecordVisibility,
} from "../schema.ts";
import {
  generateRecordId,
  readStoredActiveProfileId,
} from "../repositories/base.repository.ts";

export const ALLOWED_PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_RAW_PHOTO_BYTES = 15 * 1024 * 1024; // 15 MB raw upload cap
export const MAX_COMPRESSED_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB stored Blob cap
export const MAX_PHOTO_DIMENSION = 1280;

export interface PhotoValidationResult {
  valid: boolean;
  error?: string;
}

export interface CompressedPhotoData {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  thumbnailDataUrl?: string;
}

export function validatePhotoFile(
  file: Pick<File, "name" | "type" | "size">,
): PhotoValidationResult {
  if (
    !file.type ||
    !ALLOWED_PHOTO_MIME_TYPES.includes(
      file.type as (typeof ALLOWED_PHOTO_MIME_TYPES)[number],
    )
  ) {
    return {
      valid: false,
      error: "Please select a JPEG, PNG, WebP, or GIF image.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected image file is empty.",
    };
  }

  if (file.size > MAX_RAW_PHOTO_BYTES) {
    return {
      valid: false,
      error: "Image exceeds the 15 MB upload limit before compression.",
    };
  }

  return { valid: true };
}

function fitDimensions(
  width: number,
  height: number,
  maxDimension: number,
): { width: number; height: number } {
  if (width <= maxDimension && height <= maxDimension) {
    return { width, height };
  }
  const scale = Math.min(maxDimension / width, maxDimension / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

async function decodeImageSource(file: Blob): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      cleanup: () => bitmap.close(),
    };
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Unable to decode the image."));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressPhotoFile(
  file: File,
  maxDimension = MAX_PHOTO_DIMENSION,
): Promise<CompressedPhotoData> {
  const check = validatePhotoFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }

  if (typeof document === "undefined") {
    throw new Error("Image compression requires a browser DOM context.");
  }

  const decoded = await decodeImageSource(file);
  try {
    const target = fitDimensions(decoded.width, decoded.height, maxDimension);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable.");
    }

    ctx.drawImage(decoded.source, 0, 0, target.width, target.height);

    let mimeType = "image/webp";
    let compressed = await canvasToBlob(canvas, mimeType, 0.8);
    if (!compressed || compressed.type !== "image/webp") {
      mimeType = "image/jpeg";
      compressed = await canvasToBlob(canvas, mimeType, 0.82);
    }

    if (!compressed) {
      throw new Error("Failed to compress image.");
    }

    if (compressed.size > MAX_COMPRESSED_PHOTO_BYTES) {
      const retry = await canvasToBlob(canvas, "image/jpeg", 0.65);
      if (retry && retry.size <= MAX_COMPRESSED_PHOTO_BYTES) {
        compressed = retry;
        mimeType = "image/jpeg";
      } else {
        throw new Error(
          "Compressed image exceeds 2 MB. Please choose a smaller photo.",
        );
      }
    }

    let thumbnailDataUrl: string | undefined;
    try {
      const thumbSize = fitDimensions(decoded.width, decoded.height, 260);
      const thumbCanvas = document.createElement("canvas");
      thumbCanvas.width = thumbSize.width;
      thumbCanvas.height = thumbSize.height;
      const thumbCtx = thumbCanvas.getContext("2d");
      if (thumbCtx) {
        thumbCtx.drawImage(decoded.source, 0, 0, thumbSize.width, thumbSize.height);
        thumbnailDataUrl = thumbCanvas.toDataURL("image/webp", 0.72);
      }
    } catch {
      thumbnailDataUrl = undefined;
    }

    return {
      blob: compressed,
      mimeType,
      width: target.width,
      height: target.height,
      originalBytes: file.size,
      compressedBytes: compressed.size,
      thumbnailDataUrl,
    };
  } finally {
    decoded.cleanup();
  }
}

export function buildPhotoRecordBase(input: {
  fileName: string;
  compressed: CompressedPhotoData;
  caption?: string;
  profileId?: ProfileId;
  visibility?: RecordVisibility;
}): BasePhotoRecord {
  const profileId = input.profileId ?? readStoredActiveProfileId();
  const visibility = input.visibility ?? "shared";
  const now = new Date().toISOString();

  return {
    id: generateRecordId(),
    fileName: input.fileName,
    mimeType: input.compressed.mimeType,
    width: input.compressed.width,
    height: input.compressed.height,
    originalBytes: input.compressed.originalBytes,
    compressedBytes: input.compressed.compressedBytes,
    caption: input.caption?.trim() || undefined,
    thumbnailDataUrl: input.compressed.thumbnailDataUrl,
    blob: input.compressed.blob,
    createdAt: now,
    updatedAt: now,
    createdBy: profileId,
    updatedBy: profileId,
    visibility,
    syncStatus: "local",
  };
}

export function createPhotoPreviewUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

/**
 * Safely returns a preview URL or null when a stored photo Blob is missing or corrupted.
 */
export function safeCreatePhotoPreviewUrl(
  blob: unknown,
  fallbackThumbnailDataUrl?: string,
): { url: string | null; isObjectUrl: boolean } {
  try {
    if (typeof Blob !== "undefined" && blob instanceof Blob && blob.size > 0) {
      return { url: URL.createObjectURL(blob), isObjectUrl: true };
    }
  } catch {
    // fall through to thumbnail fallback
  }
  if (
    typeof fallbackThumbnailDataUrl === "string" &&
    fallbackThumbnailDataUrl.startsWith("data:image/")
  ) {
    return { url: fallbackThumbnailDataUrl, isObjectUrl: false };
  }
  return { url: null, isObjectUrl: false };
}

export function revokePhotoPreviewUrl(url: string): void {
  URL.revokeObjectURL(url);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== "undefined") {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to serialize photo."));
      reader.readAsDataURL(blob);
      return;
    }

    blob
      .arrayBuffer()
      .then((buffer) => {
        const base64 = Buffer.from(buffer).toString("base64");
        resolve(
          `data:${blob.type || "application/octet-stream"};base64,${base64}`,
        );
      })
      .catch(reject);
  });
}

export async function dataUrlToBlob(
  dataUrl: string,
  fallbackMimeType = "image/webp",
): Promise<Blob> {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    throw new Error("Invalid encoded photo data in backup file.");
  }

  const mimeType = match[1] || fallbackMimeType;
  const base64 = match[2];

  if (typeof atob === "function") {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType });
  }

  return new Blob([Buffer.from(base64, "base64")], { type: mimeType });
}
