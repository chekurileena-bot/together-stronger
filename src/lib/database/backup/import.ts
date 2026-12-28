import { saveBibleReaderPreferences } from "../../../features/bible/reader-prefs.ts";
import {
  normalizeLocalSettings,
  saveLocalSettings,
} from "../../storage/local-storage.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  BasePhotoRecord,
  JournalPhotoRecord,
  MealPhotoRecord,
  MemoryPhotoRecord,
} from "../schema.ts";
import { dataUrlToBlob } from "../storage/image-service.ts";
import {
  BACKUP_SCHEMA_VERSION,
  type DatabaseBackupPayloadV2,
  type DatabaseBackupStores,
  type SerializedPhotoPayload,
} from "./export.ts";

const STORE_KEYS: (keyof DatabaseBackupStores)[] = [
  "profiles",
  "habits",
  "habitLogs",
  "tasks",
  "assignments",
  "goals",
  "goalProgress",
  "bibleReadingPlans",
  "bibleReadings",
  "bibleNotes",
  "savedVerses",
  "bibleTranslations",
  "bibleChapters",
  "bibleVerseAnnotations",
  "prayerRequests",
  "prayerUpdates",
  "prayerLogs",
  "prayerJournalEntries",
  "focusSessions",
  "healthLogs",
  "stepLogs",
  "waterLogs",
  "sleepLogs",
  "earnings",
  "expenses",
  "meals",
  "screenTimeLogs",
  "memories",
  "journalEntries",
  "gratitudeEntries",
  "dailyQuotes",
  "achievements",
  "notifications",
  "calendarEvents",
];

export type BackupRestoreMode = "merge_skip_duplicates" | "replace_all";

export interface DuplicateDetectionReport {
  incomingRecords: number;
  incomingPhotos: number;
  duplicateRecords: number;
  duplicatePhotos: number;
  newRecords: number;
  newPhotos: number;
  existingRecordsInDb: number;
}

export interface BackupImportSummary {
  schemaVersion: number;
  exportedAt: string;
  workspaceName: string;
  photosIncluded: boolean;
  duplicates: DuplicateDetectionReport;
}

export type BackupInspectionResult =
  | {
      valid: true;
      payload: DatabaseBackupPayloadV2;
      summary: BackupImportSummary;
    }
  | { valid: false; error: string };

function validatePhotoArray<T extends BasePhotoRecord>(
  items: unknown,
): items is SerializedPhotoPayload<T>[] {
  if (!Array.isArray(items)) return false;
  return items.every((item) => {
    if (!item || typeof item !== "object") return false;
    const candidate = item as Partial<SerializedPhotoPayload<T>>;
    return Boolean(
      candidate.meta &&
        typeof candidate.meta === "object" &&
        typeof candidate.meta.id === "string" &&
        typeof candidate.dataUrl === "string" &&
        candidate.dataUrl.startsWith("data:"),
    );
  });
}

export function validateBackupStructure(
  raw: unknown,
):
  | { valid: true; payload: DatabaseBackupPayloadV2 }
  | { valid: false; error: string } {
  if (!raw || typeof raw !== "object") {
    return { valid: false, error: "Backup file must be a JSON object." };
  }

  const candidate = raw as Partial<DatabaseBackupPayloadV2>;
  if (candidate.appName !== "Together Stronger") {
    return {
      valid: false,
      error: "This file is not a Together Stronger backup.",
    };
  }

  if (candidate.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      valid: false,
      error: `Unsupported backup version (${String(candidate.schemaVersion)}). Expected version ${BACKUP_SCHEMA_VERSION}.`,
    };
  }

  if (typeof candidate.exportedAt !== "string") {
    return { valid: false, error: "Backup is missing export timestamp." };
  }

  if (!candidate.stores || typeof candidate.stores !== "object") {
    return { valid: false, error: "Backup is missing IndexedDB stores." };
  }

  const normalizedStores: Record<string, unknown> = {
    ...(candidate.stores as unknown as Record<string, unknown>),
  };

  for (const key of STORE_KEYS) {
    let rows = normalizedStores[key];
    // Pre-v5/v6/v7 backups did not contain Stage 5/6 stores; treat missing as empty
    if (
      (key === "bibleReadingPlans" ||
        key === "bibleTranslations" ||
        key === "bibleChapters" ||
        key === "bibleVerseAnnotations" ||
        key === "prayerLogs" ||
        key === "prayerJournalEntries") &&
      rows === undefined
    ) {
      rows = [];
      normalizedStores[key] = [];
    }
    if (!Array.isArray(rows)) {
      return {
        valid: false,
        error: `Backup store "${key}" is missing or malformed.`,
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
          error: `Backup store "${key}" contains a record without a valid id.`,
        };
      }
    }
  }

  if (!candidate.photos || typeof candidate.photos !== "object") {
    return { valid: false, error: "Backup photos section is missing." };
  }

  if (
    !validatePhotoArray<MealPhotoRecord>(candidate.photos.mealPhotos) ||
    !validatePhotoArray<MemoryPhotoRecord>(candidate.photos.memoryPhotos) ||
    !validatePhotoArray<JournalPhotoRecord>(candidate.photos.journalPhotos)
  ) {
    return {
      valid: false,
      error: "Backup contains malformed photo attachment entries.",
    };
  }

  const candidateReaderPrefs = (
    candidate as { readerPreferences?: Record<string, unknown> }
  ).readerPreferences;

  return {
    valid: true,
    payload: {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      appName: "Together Stronger",
      exportedAt: candidate.exportedAt,
      photosIncluded: Boolean(candidate.photosIncluded),
      bibleChaptersIncluded:
        (candidate as { bibleChaptersIncluded?: unknown })
          .bibleChaptersIncluded !== false,
      settings: normalizeLocalSettings(candidate.settings),
      readerPreferences:
        candidateReaderPrefs && typeof candidateReaderPrefs === "object"
          ? {
              translationCode:
                typeof candidateReaderPrefs.translationCode === "string"
                  ? candidateReaderPrefs.translationCode
                  : "WEB",
              lastBook:
                typeof candidateReaderPrefs.lastBook === "string"
                  ? candidateReaderPrefs.lastBook
                  : "Genesis",
              lastChapter:
                typeof candidateReaderPrefs.lastChapter === "number"
                  ? candidateReaderPrefs.lastChapter
                  : 1,
              fontSize:
                candidateReaderPrefs.fontSize === "sm" ||
                candidateReaderPrefs.fontSize === "md" ||
                candidateReaderPrefs.fontSize === "lg" ||
                candidateReaderPrefs.fontSize === "xl"
                  ? candidateReaderPrefs.fontSize
                  : "md",
              lineSpacing:
                candidateReaderPrefs.lineSpacing === "compact" ||
                candidateReaderPrefs.lineSpacing === "comfortable" ||
                candidateReaderPrefs.lineSpacing === "relaxed"
                  ? candidateReaderPrefs.lineSpacing
                  : "comfortable",
              themeMode:
                candidateReaderPrefs.themeMode === "dark" ? "dark" : "light",
            }
          : undefined,
      stores: normalizedStores as unknown as DatabaseBackupStores,
      photos: candidate.photos,
    },
  };
}

/**
 * Parses, validates, and checks for duplicate records against the current IndexedDB state
 * before any destructive or merge operation happens.
 */
export async function inspectBackupImport(
  jsonText: string,
  db: TogetherStrongerDb = getDatabase(),
): Promise<BackupInspectionResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      valid: false,
      error: "Could not parse JSON. Please select a valid .json backup file.",
    };
  }

  const check = validateBackupStructure(parsed);
  if (!check.valid) {
    return check;
  }

  const { payload } = check;
  let incomingRecords = 0;
  let duplicateRecords = 0;
  let existingRecordsInDb = 0;

  for (const key of STORE_KEYS) {
    const table = db.table<{ id: string }, string>(key);
    const existingRows = await table.toArray();
    existingRecordsInDb += existingRows.length;
    const existingIds = new Set(existingRows.map((row) => row.id));

    const incomingRows = payload.stores[key];
    incomingRecords += incomingRows.length;
    for (const row of incomingRows) {
      if (existingIds.has(row.id)) {
        duplicateRecords += 1;
      }
    }
  }

  const existingMealPhotoIds = new Set(
    (await db.mealPhotos.toArray()).map((p) => p.id),
  );
  const existingMemoryPhotoIds = new Set(
    (await db.memoryPhotos.toArray()).map((p) => p.id),
  );
  const existingJournalPhotoIds = new Set(
    (await db.journalPhotos.toArray()).map((p) => p.id),
  );

  existingRecordsInDb +=
    existingMealPhotoIds.size +
    existingMemoryPhotoIds.size +
    existingJournalPhotoIds.size;

  const incomingPhotos =
    payload.photos.mealPhotos.length +
    payload.photos.memoryPhotos.length +
    payload.photos.journalPhotos.length;

  let duplicatePhotos = 0;
  for (const p of payload.photos.mealPhotos) {
    if (existingMealPhotoIds.has(p.meta.id)) duplicatePhotos += 1;
  }
  for (const p of payload.photos.memoryPhotos) {
    if (existingMemoryPhotoIds.has(p.meta.id)) duplicatePhotos += 1;
  }
  for (const p of payload.photos.journalPhotos) {
    if (existingJournalPhotoIds.has(p.meta.id)) duplicatePhotos += 1;
  }

  return {
    valid: true,
    payload,
    summary: {
      schemaVersion: payload.schemaVersion,
      exportedAt: payload.exportedAt,
      workspaceName: payload.settings.workspaceName,
      photosIncluded: payload.photosIncluded,
      duplicates: {
        incomingRecords,
        incomingPhotos,
        duplicateRecords,
        duplicatePhotos,
        newRecords: incomingRecords - duplicateRecords,
        newPhotos: incomingPhotos - duplicatePhotos,
        existingRecordsInDb,
      },
    },
  };
}

async function deserializePhotos<T extends BasePhotoRecord>(
  items: SerializedPhotoPayload<T>[],
): Promise<T[]> {
  return Promise.all(
    items.map(async ({ meta, dataUrl }) => {
      const blob = await dataUrlToBlob(dataUrl, meta.mimeType);
      return {
        ...meta,
        blob,
      } as T;
    }),
  );
}

/**
 * Restores a validated backup inside an atomic Dexie transaction.
 * Requires explicit caller confirmation via `mode`.
 */
export async function applyBackupImport(
  payload: DatabaseBackupPayloadV2,
  mode: BackupRestoreMode,
  db: TogetherStrongerDb = getDatabase(),
): Promise<{ importedRecords: number; importedPhotos: number; skippedDuplicates: number }> {
  const [mealPhotos, memoryPhotos, journalPhotos] = await Promise.all([
    deserializePhotos<MealPhotoRecord>(payload.photos.mealPhotos),
    deserializePhotos<MemoryPhotoRecord>(payload.photos.memoryPhotos),
    deserializePhotos<JournalPhotoRecord>(payload.photos.journalPhotos),
  ]);

  let importedRecords = 0;
  let importedPhotos = 0;
  let skippedDuplicates = 0;

  await db.transaction("rw", db.tables, async () => {
    if (mode === "replace_all") {
      for (const table of db.tables) {
        await table.clear();
      }
      for (const key of STORE_KEYS) {
        const rows = payload.stores[key];
        if (rows.length > 0) {
          await db.table(key).bulkPut(rows);
          importedRecords += rows.length;
        }
      }
      if (mealPhotos.length > 0) {
        await db.mealPhotos.bulkPut(mealPhotos);
        importedPhotos += mealPhotos.length;
      }
      if (memoryPhotos.length > 0) {
        await db.memoryPhotos.bulkPut(memoryPhotos);
        importedPhotos += memoryPhotos.length;
      }
      if (journalPhotos.length > 0) {
        await db.journalPhotos.bulkPut(journalPhotos);
        importedPhotos += journalPhotos.length;
      }
    } else {
      for (const key of STORE_KEYS) {
        const table = db.table<{ id: string }, string>(key);
        const existingIds = new Set((await table.toArray()).map((r) => r.id));
        const rows = payload.stores[key];
        const fresh = rows.filter((row) => !existingIds.has(row.id));
        skippedDuplicates += rows.length - fresh.length;
        if (fresh.length > 0) {
          await table.bulkAdd(fresh);
          importedRecords += fresh.length;
        }
      }

      const mergePhotoTable = async <T extends BasePhotoRecord>(
        table: {
          toArray: () => Promise<T[]>;
          bulkAdd: (rows: T[]) => Promise<unknown>;
        },
        incoming: T[],
      ) => {
        const existingIds = new Set((await table.toArray()).map((p) => p.id));
        const fresh = incoming.filter((p) => !existingIds.has(p.id));
        skippedDuplicates += incoming.length - fresh.length;
        if (fresh.length > 0) {
          await table.bulkAdd(fresh);
          importedPhotos += fresh.length;
        }
      };

      await mergePhotoTable(db.mealPhotos, mealPhotos);
      await mergePhotoTable(db.memoryPhotos, memoryPhotos);
      await mergePhotoTable(db.journalPhotos, journalPhotos);
    }
  });

  if (mode === "replace_all") {
    saveLocalSettings(payload.settings);
    if (payload.readerPreferences) {
      saveBibleReaderPreferences(payload.readerPreferences);
    }
  }

  return { importedRecords, importedPhotos, skippedDuplicates };
}
