import {
  getLocalSettings,
  resetLocalSettings,
} from "../../storage/local-storage.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";

const HIGH_LOCAL_USAGE_BYTES = 50 * 1024 * 1024; // 50 MB warning threshold
const BACKUP_REMINDER_DAYS = 7;

export interface ImageStorageBreakdown {
  mealPhotoCount: number;
  memoryPhotoCount: number;
  journalPhotoCount: number;
  totalPhotoCount: number;
  totalPhotoBytes: number;
}

export interface StorageManagerReport {
  estimateSupported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  percentUsed: number | null;
  persisted: boolean | null;
  persistSupported: boolean;
  totalRecords: number;
  images: ImageStorageBreakdown;
  lastBackupAt: string | null;
  backupReminder: boolean;
  backupReminderMessage: string | null;
  isWarning: boolean;
  warningMessage: string | null;
}

export interface PersistentStorageResult {
  supported: boolean;
  granted: boolean;
  message: string;
}

export async function getStorageManagerReport(
  db: TogetherStrongerDb = getDatabase(),
): Promise<StorageManagerReport> {
  const settings = getLocalSettings();

  let totalRecords = 0;
  for (const table of db.tables) {
    totalRecords += await table.count();
  }

  const [mealPhotos, memoryPhotos, journalPhotos] = await Promise.all([
    db.mealPhotos.toArray(),
    db.memoryPhotos.toArray(),
    db.journalPhotos.toArray(),
  ]);

  const sumBytes = (rows: { compressedBytes: number; blob?: Blob }[]) =>
    rows.reduce((sum, item) => sum + (item.compressedBytes || item.blob?.size || 0), 0);

  const images: ImageStorageBreakdown = {
    mealPhotoCount: mealPhotos.length,
    memoryPhotoCount: memoryPhotos.length,
    journalPhotoCount: journalPhotos.length,
    totalPhotoCount:
      mealPhotos.length + memoryPhotos.length + journalPhotos.length,
    totalPhotoBytes:
      sumBytes(mealPhotos) + sumBytes(memoryPhotos) + sumBytes(journalPhotos),
  };

  let estimateSupported = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let percentUsed: number | null = null;
  let persisted: boolean | null = null;
  let persistSupported = false;

  if (typeof navigator !== "undefined" && navigator.storage) {
    if (typeof navigator.storage.estimate === "function") {
      try {
        const estimate = await navigator.storage.estimate();
        estimateSupported = true;
        usageBytes =
          typeof estimate.usage === "number" ? estimate.usage : null;
        quotaBytes =
          typeof estimate.quota === "number" ? estimate.quota : null;
        if (usageBytes !== null && quotaBytes && quotaBytes > 0) {
          percentUsed = Math.round((usageBytes / quotaBytes) * 1000) / 10;
        }
      } catch {
        estimateSupported = false;
      }
    }

    if (typeof navigator.storage.persisted === "function") {
      persistSupported = typeof navigator.storage.persist === "function";
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        persisted = null;
      }
    }
  }

  let isWarning = false;
  let warningMessage: string | null = null;

  if (
    percentUsed !== null &&
    percentUsed >= settings.storageWarningThresholdPercent
  ) {
    isWarning = true;
    warningMessage = `Browser storage is ${percentUsed}% full. Export a JSON backup and consider pruning older photos.`;
  } else if (
    (usageBytes !== null && usageBytes >= HIGH_LOCAL_USAGE_BYTES) ||
    images.totalPhotoBytes >= HIGH_LOCAL_USAGE_BYTES
  ) {
    isWarning = true;
    warningMessage =
      "Stored IndexedDB data or photos exceed 50 MB on this device. Remember to keep an updated backup.";
  }

  let backupReminder = false;
  let backupReminderMessage: string | null = null;

  // Ignore default 2 seeded profiles when checking whether user has data worth backing up
  const userRecordsCount = Math.max(0, totalRecords - 2);
  if (userRecordsCount > 0 && !settings.lastBackupAt) {
    backupReminder = true;
    backupReminderMessage =
      "You have local records on this device without a recent JSON backup. Download a backup to prevent accidental data loss.";
  } else if (settings.lastBackupAt) {
    const daysSince =
      (Date.now() - new Date(settings.lastBackupAt).getTime()) /
      (1000 * 60 * 60 * 24);
    if (daysSince >= BACKUP_REMINDER_DAYS) {
      backupReminder = true;
      backupReminderMessage = `Your last backup was ${Math.floor(daysSince)} days ago. Consider exporting a fresh backup.`;
    }
  }

  return {
    estimateSupported,
    usageBytes,
    quotaBytes,
    percentUsed,
    persisted,
    persistSupported,
    totalRecords,
    images,
    lastBackupAt: settings.lastBackupAt,
    backupReminder,
    backupReminderMessage,
    isWarning,
    warningMessage,
  };
}

/**
 * Requests durable storage permission from the browser where supported.
 * Browser approval is heuristic and not guaranteed.
 */
export async function requestPersistentStorage(): Promise<PersistentStorageResult> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.persist !== "function"
  ) {
    return {
      supported: false,
      granted: false,
      message:
        "This browser does not support navigator.storage.persist(). Export regular JSON backups to protect your data.",
    };
  }

  try {
    const granted = await navigator.storage.persist();
    return {
      supported: true,
      granted,
      message: granted
        ? "Persistent storage was granted by this browser. Browser eviction is less likely, though manual clearing of site data can still remove records."
        : "The browser did not grant persistent storage right now (approval is browser-controlled and not guaranteed). Keep regular JSON backups.",
    };
  } catch {
    return {
      supported: true,
      granted: false,
      message:
        "Unable to request persistent storage from this browser. Keep regular JSON backups.",
    };
  }
}

export async function clearAllDatabaseRecords(
  db: TogetherStrongerDb = getDatabase(),
): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }
  });
}

export async function resetAllLocalData(
  db: TogetherStrongerDb = getDatabase(),
): Promise<void> {
  await clearAllDatabaseRecords(db);
  resetLocalSettings();
}
