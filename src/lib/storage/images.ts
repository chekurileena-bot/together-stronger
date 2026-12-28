import {
  buildNewSyncMetadata,
  getLocalDb,
  type TogetherStrongerDatabase,
} from "./database.ts";
import { getActiveProfileId } from "./local-storage.ts";
import type {
  LocalProfileId,
  PhotoEntityType,
  PhotoRecord,
} from "./storage-types";

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

export const MAX_RAW_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB input guard
export const MAX_COMPRESSED_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB stored limit
export const MAX_IMAGE_DIMENSION = 1280;

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export interface CompressedImageOutput {
  blob: Blob;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

export function validateImageFile(
  file: Pick<File, "type" | "size" | "name">,
): ImageValidationResult {
  if (!file.type || !ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: "Please choose a JPEG, PNG, WebP, or GIF image.",
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "The selected image file is empty.",
    };
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    return {
      valid: false,
      error: "Image is too large (maximum 15 MB before compression).",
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

async function decodeImageDimensions(file: Blob): Promise<{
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
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Could not decode image."));
      element.src = objectUrl;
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

/**
 * Compresses an uploaded image in the browser using Canvas before saving to IndexedDB.
 */
export async function compressImageFile(
  file: File,
  maxDimension = MAX_IMAGE_DIMENSION,
): Promise<CompressedImageOutput> {
  const validation = validateImageFile(file);
  if (!validation.valid) {
    throw new Error(validation.error);
  }

  if (typeof document === "undefined") {
    throw new Error("Image compression is only available in the browser.");
  }

  const decoded = await decodeImageDimensions(file);
  try {
    const target = fitDimensions(decoded.width, decoded.height, maxDimension);
    const canvas = document.createElement("canvas");
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D context is unavailable in this browser.");
    }

    ctx.drawImage(decoded.source, 0, 0, target.width, target.height);

    // Prefer WebP; fall back to JPEG if browser returns PNG/null
    let outputMime = "image/webp";
    let compressed = await canvasToBlob(canvas, outputMime, 0.8);
    if (!compressed || compressed.type !== "image/webp") {
      outputMime = "image/jpeg";
      compressed = await canvasToBlob(canvas, outputMime, 0.82);
    }

    if (!compressed) {
      throw new Error("Failed to compress the selected image.");
    }

    if (compressed.size > MAX_COMPRESSED_IMAGE_BYTES) {
      const retry = await canvasToBlob(canvas, "image/jpeg", 0.65);
      if (retry && retry.size <= MAX_COMPRESSED_IMAGE_BYTES) {
        compressed = retry;
        outputMime = "image/jpeg";
      } else {
        throw new Error(
          "Compressed image still exceeds 2 MB. Please choose a smaller photo.",
        );
      }
    }

    return {
      blob: compressed,
      mimeType: outputMime,
      width: target.width,
      height: target.height,
      originalBytes: file.size,
      compressedBytes: compressed.size,
    };
  } finally {
    decoded.cleanup();
  }
}

export interface SavePhotoOptions {
  entityType: PhotoEntityType;
  entityId: string;
  fileName: string;
  compressed: CompressedImageOutput;
  caption?: string;
  profileId?: LocalProfileId;
  db?: TogetherStrongerDatabase;
}

export async function savePhotoToIndexedDb({
  entityType,
  entityId,
  fileName,
  compressed,
  caption,
  profileId = getActiveProfileId(),
  db = getLocalDb(),
}: SavePhotoOptions): Promise<PhotoRecord> {
  const record: PhotoRecord = {
    ...buildNewSyncMetadata(profileId),
    entityType,
    entityId,
    fileName,
    mimeType: compressed.mimeType,
    width: compressed.width,
    height: compressed.height,
    originalBytes: compressed.originalBytes,
    compressedBytes: compressed.compressedBytes,
    caption: caption?.trim() || undefined,
    blob: compressed.blob,
  };

  await db.photos.add(record);
  return record;
}

export async function saveImageFile(
  file: File,
  options: {
    entityType: PhotoEntityType;
    entityId: string;
    caption?: string;
    profileId?: LocalProfileId;
    db?: TogetherStrongerDatabase;
  },
): Promise<PhotoRecord> {
  const compressed = await compressImageFile(file);
  return savePhotoToIndexedDb({
    entityType: options.entityType,
    entityId: options.entityId,
    fileName: file.name,
    compressed,
    caption: options.caption,
    profileId: options.profileId,
    db: options.db,
  });
}

export async function listPhotosForEntity(
  entityType: PhotoEntityType,
  entityId: string,
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<PhotoRecord[]> {
  return db.photos
    .where("[entityType+entityId]")
    .equals([entityType, entityId])
    .toArray();
}

export async function listAllPhotos(
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<PhotoRecord[]> {
  return db.photos.orderBy("createdAt").reverse().toArray();
}

/**
 * Deletes a photo only if the active profile matches the profile that uploaded it.
 */
export async function deleteOwnedPhoto(
  photoId: string,
  actorProfileId: LocalProfileId = getActiveProfileId(),
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<void> {
  const photo = await db.photos.get(photoId);
  if (!photo) {
    throw new Error("Photo not found.");
  }

  if (photo.createdBy !== actorProfileId) {
    throw new Error(
      `Only the ${photo.createdBy} partner profile who uploaded this picture can delete it.`,
    );
  }

  await db.photos.delete(photoId);
}

export function createPhotoPreviewUrl(blob: Blob): string {
  return URL.createObjectURL(blob);
}

export function revokePhotoPreviewUrl(url: string): void {
  URL.revokeObjectURL(url);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    if (typeof FileReader !== "undefined") {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("Failed to encode image backup."));
      reader.readAsDataURL(blob);
      return;
    }

    // Node fallback for automated tests
    blob
      .arrayBuffer()
      .then((buffer) => {
        const base64 = Buffer.from(buffer).toString("base64");
        resolve(`data:${blob.type || "application/octet-stream"};base64,${base64}`);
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

  const buffer = Buffer.from(base64, "base64");
  return new Blob([buffer], { type: mimeType });
}
