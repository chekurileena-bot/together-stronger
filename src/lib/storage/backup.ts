import {
  getLocalDb,
  type TogetherStrongerDatabase,
} from "./database.ts";
import { blobToDataUrl, dataUrlToBlob } from "./images.ts";
import {
  getLocalSettings,
  normalizeLocalSettings,
  recordLastBackupTimestamp,
  saveLocalSettings,
} from "./local-storage.ts";
import type {
  BackupPayloadV1,
  BackupTablesPayload,
  PhotoRecord,
  SerializedPhotoRecord,
} from "./storage-types";

const TABLE_KEYS: (keyof BackupTablesPayload)[] = [
  "habits",
  "habitCompletions",
  "tasks",
  "assignments",
  "monthlyGoals",
  "bibleReadings",
  "bibleNotes",
  "prayerRequests",
  "studySessions",
  "stepLogs",
  "waterLogs",
  "screenTimeLogs",
  "earnings",
  "expenses",
  "meals",
  "memories",
  "journalEntries",
  "gratitudeEntries",
  "favoriteQuotes",
  "achievements",
];

export interface BackupSummary {
  exportedAt: string;
  totalRecords: number;
  photoCount: number;
  workspaceName: string;
}

export type BackupValidationResult =
  | { valid: true; payload: BackupPayloadV1; summary: BackupSummary }
  | { valid: false; error: string };

export async function exportBackupPayload(
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<BackupPayloadV1> {
  const exportedAt = new Date().toISOString();
  const settings = recordLastBackupTimestamp(exportedAt);

  const tables: BackupTablesPayload = {
    habits: await db.habits.toArray(),
    habitCompletions: await db.habitCompletions.toArray(),
    tasks: await db.tasks.toArray(),
    assignments: await db.assignments.toArray(),
    monthlyGoals: await db.monthlyGoals.toArray(),
    bibleReadings: await db.bibleReadings.toArray(),
    bibleNotes: await db.bibleNotes.toArray(),
    prayerRequests: await db.prayerRequests.toArray(),
    studySessions: await db.studySessions.toArray(),
    stepLogs: await db.stepLogs.toArray(),
    waterLogs: await db.waterLogs.toArray(),
    screenTimeLogs: await db.screenTimeLogs.toArray(),
    earnings: await db.earnings.toArray(),
    expenses: await db.expenses.toArray(),
    meals: await db.meals.toArray(),
    memories: await db.memories.toArray(),
    journalEntries: await db.journalEntries.toArray(),
    gratitudeEntries: await db.gratitudeEntries.toArray(),
    favoriteQuotes: await db.favoriteQuotes.toArray(),
    achievements: await db.achievements.toArray(),
  };

  const rawPhotos = await db.photos.toArray();
  const photos: SerializedPhotoRecord[] = await Promise.all(
    rawPhotos.map(async ({ blob, ...rest }) => ({
      ...rest,
      dataUrl: await blobToDataUrl(blob),
    })),
  );

  return {
    schemaVersion: 1,
    appName: "Together Stronger",
    exportedAt,
    settings,
    tables,
    photos,
  };
}

export function triggerBackupDownload(payload: BackupPayloadV1): string {
  const dateStamp = payload.exportedAt.slice(0, 10);
  const fileName = `together-stronger-backup-${dateStamp}.json`;
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);

  return fileName;
}

export function validateBackupPayload(raw: unknown): BackupValidationResult {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Backup file must contain a JSON object." };
  }

  const candidate = raw as Partial<BackupPayloadV1>;

  if (candidate.appName !== "Together Stronger") {
    return {
      valid: false,
      error: "This file does not appear to be a Together Stronger backup.",
    };
  }

  if (candidate.schemaVersion !== 1) {
    return {
      valid: false,
      error: `Unsupported backup schema version: ${String(candidate.schemaVersion)}.`,
    };
  }

  if (typeof candidate.exportedAt !== "string") {
    return { valid: false, error: "Backup is missing export timestamp." };
  }

  if (!candidate.tables || typeof candidate.tables !== "object") {
    return { valid: false, error: "Backup is missing application data tables." };
  }

  let totalRecords = 0;
  for (const key of TABLE_KEYS) {
    const rows = (candidate.tables as unknown as Record<string, unknown>)[key];
    if (!Array.isArray(rows)) {
      return {
        valid: false,
        error: `Backup table "${key}" is missing or malformed.`,
      };
    }
    for (const row of rows) {
      if (
        !row ||
        typeof row !== "object" ||
        typeof (row as { id?: unknown }).id !== "string"
      ) {
        return {
          valid: false,
          error: `Backup table "${key}" contains a record without a valid string id.`,
        };
      }
    }
    totalRecords += rows.length;
  }

  if (!Array.isArray(candidate.photos)) {
    return { valid: false, error: "Backup photos list is missing or malformed." };
  }

  for (const photo of candidate.photos) {
    if (
      !photo ||
      typeof photo !== "object" ||
      typeof photo.id !== "string" ||
      typeof photo.dataUrl !== "string" ||
      !photo.dataUrl.startsWith("data:")
    ) {
      return {
        valid: false,
        error: "Backup contains a malformed photo attachment.",
      };
    }
  }

  const settings = normalizeLocalSettings(
    candidate.settings ?? getLocalSettings(),
  );

  return {
    valid: true,
    payload: {
      schemaVersion: 1,
      appName: "Together Stronger",
      exportedAt: candidate.exportedAt,
      settings,
      tables: candidate.tables,
      photos: candidate.photos,
    },
    summary: {
      exportedAt: candidate.exportedAt,
      totalRecords,
      photoCount: candidate.photos.length,
      workspaceName: settings.workspaceName,
    },
  };
}

export async function parseAndValidateBackupFile(
  jsonText: string,
): Promise<BackupValidationResult> {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    return validateBackupPayload(parsed);
  } catch {
    return {
      valid: false,
      error: "Could not parse JSON. Please choose a valid backup .json file.",
    };
  }
}

export async function restoreBackupPayload(
  payload: BackupPayloadV1,
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<void> {
  const photos: PhotoRecord[] = await Promise.all(
    payload.photos.map(async ({ dataUrl, ...rest }) => {
      const blob = await dataUrlToBlob(dataUrl, rest.mimeType);
      return {
        ...rest,
        blob,
      };
    }),
  );

  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }

    await db.habits.bulkPut(payload.tables.habits);
    await db.habitCompletions.bulkPut(payload.tables.habitCompletions);
    await db.tasks.bulkPut(payload.tables.tasks);
    await db.assignments.bulkPut(payload.tables.assignments);
    await db.monthlyGoals.bulkPut(payload.tables.monthlyGoals);
    await db.bibleReadings.bulkPut(payload.tables.bibleReadings);
    await db.bibleNotes.bulkPut(payload.tables.bibleNotes);
    await db.prayerRequests.bulkPut(payload.tables.prayerRequests);
    await db.studySessions.bulkPut(payload.tables.studySessions);
    await db.stepLogs.bulkPut(payload.tables.stepLogs);
    await db.waterLogs.bulkPut(payload.tables.waterLogs);
    await db.screenTimeLogs.bulkPut(payload.tables.screenTimeLogs);
    await db.earnings.bulkPut(payload.tables.earnings);
    await db.expenses.bulkPut(payload.tables.expenses);
    await db.meals.bulkPut(payload.tables.meals);
    await db.memories.bulkPut(payload.tables.memories);
    await db.journalEntries.bulkPut(payload.tables.journalEntries);
    await db.gratitudeEntries.bulkPut(payload.tables.gratitudeEntries);
    await db.favoriteQuotes.bulkPut(payload.tables.favoriteQuotes);
    await db.achievements.bulkPut(payload.tables.achievements);

    if (photos.length > 0) {
      await db.photos.bulkPut(photos);
    }
  });

  saveLocalSettings(payload.settings);
}
