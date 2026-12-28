import {
  readBibleReaderPreferences,
  type BibleReaderPreferences,
} from "../../../features/bible/reader-prefs.ts";
import {
  getLocalSettings,
  recordLastBackupTimestamp,
} from "../../storage/local-storage.ts";
import type { LocalWorkspaceSettings } from "../../storage/storage-types.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
  BasePhotoRecord,
  BibleChapterRecord,
  BibleNoteRecord,
  BibleReadingPlanRecord,
  BibleReadingRecord,
  BibleTranslationRecord,
  BibleVerseAnnotationRecord,
  CalendarEventRecord,
  DailyQuoteRecord,
  EarningRecord,
  ExpenseRecord,
  FocusSessionRecord,
  GoalProgressRecord,
  GoalRecord,
  GratitudeEntryRecord,
  HabitLogRecord,
  HabitRecord,
  HealthLogRecord,
  JournalEntryRecord,
  JournalPhotoRecord,
  MealPhotoRecord,
  MealRecord,
  MemoryPhotoRecord,
  MemoryRecord,
  NotificationRecord,
  PrayerJournalEntryRecord,
  PrayerLogRecord,
  PrayerRequestRecord,
  PrayerUpdateRecord,
  ProfileRecord,
  SavedVerseRecord,
  ScreenTimeLogRecord,
  SleepLogRecord,
  StepLogRecord,
  TaskRecord,
  WaterLogRecord,
} from "../schema.ts";
import { blobToDataUrl } from "../storage/image-service.ts";

export const BACKUP_SCHEMA_VERSION = 2;

export interface SerializedPhotoPayload<T extends BasePhotoRecord> {
  meta: Omit<T, "blob">;
  dataUrl: string;
}

export interface DatabaseBackupStores {
  profiles: ProfileRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  goals: GoalRecord[];
  goalProgress: GoalProgressRecord[];
  bibleReadingPlans: BibleReadingPlanRecord[];
  bibleReadings: BibleReadingRecord[];
  bibleNotes: BibleNoteRecord[];
  savedVerses: SavedVerseRecord[];
  bibleTranslations: BibleTranslationRecord[];
  bibleChapters: BibleChapterRecord[];
  bibleVerseAnnotations: BibleVerseAnnotationRecord[];
  prayerRequests: PrayerRequestRecord[];
  prayerUpdates: PrayerUpdateRecord[];
  prayerLogs: PrayerLogRecord[];
  prayerJournalEntries: PrayerJournalEntryRecord[];
  focusSessions: FocusSessionRecord[];
  healthLogs: HealthLogRecord[];
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  sleepLogs: SleepLogRecord[];
  earnings: EarningRecord[];
  expenses: ExpenseRecord[];
  meals: MealRecord[];
  screenTimeLogs: ScreenTimeLogRecord[];
  memories: MemoryRecord[];
  journalEntries: JournalEntryRecord[];
  gratitudeEntries: GratitudeEntryRecord[];
  dailyQuotes: DailyQuoteRecord[];
  achievements: AchievementRecord[];
  notifications: NotificationRecord[];
  calendarEvents: CalendarEventRecord[];
}

export interface DatabaseBackupPhotos {
  mealPhotos: SerializedPhotoPayload<MealPhotoRecord>[];
  memoryPhotos: SerializedPhotoPayload<MemoryPhotoRecord>[];
  journalPhotos: SerializedPhotoPayload<JournalPhotoRecord>[];
}

export interface DatabaseBackupPayloadV2 {
  schemaVersion: 2;
  appName: "Together Stronger";
  exportedAt: string;
  photosIncluded: boolean;
  bibleChaptersIncluded?: boolean;
  settings: LocalWorkspaceSettings;
  readerPreferences?: BibleReaderPreferences;
  stores: DatabaseBackupStores;
  photos: DatabaseBackupPhotos;
}

export interface ExportBackupOptions {
  includePhotos?: boolean;
  includeBibleChapters?: boolean;
}

export interface BackupSizeEstimate {
  bibleChaptersCount: number;
  bibleChaptersBytes: number;
  totalEstimatedBytes: number;
  isLargeBackup: boolean;
}

export async function estimateBackupExportSize(
  options: ExportBackupOptions = {},
  db: TogetherStrongerDb = getDatabase(),
): Promise<BackupSizeEstimate> {
  const includeBibleChapters = options.includeBibleChapters ?? true;
  const bibleChapters = await db.bibleChapters.toArray();
  const bibleChaptersCount = bibleChapters.length;

  let bibleChaptersBytes = 0;
  for (const ch of bibleChapters) {
    bibleChaptersBytes += JSON.stringify(ch).length;
  }

  let nonChapterBytes = 0;
  for (const table of db.tables) {
    if (
      table.name === "bibleChapters" ||
      table.name === "mealPhotos" ||
      table.name === "memoryPhotos" ||
      table.name === "journalPhotos"
    ) {
      continue;
    }
    const rows = await table.toArray();
    for (const row of rows) {
      nonChapterBytes += JSON.stringify(row).length;
    }
  }

  const totalEstimatedBytes =
    nonChapterBytes + (includeBibleChapters ? bibleChaptersBytes : 0);

  return {
    bibleChaptersCount,
    bibleChaptersBytes,
    totalEstimatedBytes,
    isLargeBackup: totalEstimatedBytes >= 2 * 1024 * 1024,
  };
}

async function serializePhotos<T extends BasePhotoRecord>(
  rows: T[],
): Promise<SerializedPhotoPayload<T>[]> {
  return Promise.all(
    rows.map(async ({ blob, ...meta }) => ({
      meta,
      dataUrl: await blobToDataUrl(blob),
    })),
  );
}

export async function exportDatabaseBackup(
  options: ExportBackupOptions = {},
  db: TogetherStrongerDb = getDatabase(),
): Promise<DatabaseBackupPayloadV2> {
  const includePhotos = options.includePhotos ?? true;
  const includeBibleChapters = options.includeBibleChapters ?? true;
  const exportedAt = new Date().toISOString();
  const settings = recordLastBackupTimestamp(exportedAt) ?? getLocalSettings();
  const readerPreferences = readBibleReaderPreferences();

  const stores: DatabaseBackupStores = {
    profiles: await db.profiles.toArray(),
    habits: await db.habits.toArray(),
    habitLogs: await db.habitLogs.toArray(),
    tasks: await db.tasks.toArray(),
    assignments: await db.assignments.toArray(),
    goals: await db.goals.toArray(),
    goalProgress: await db.goalProgress.toArray(),
    bibleReadingPlans: await db.bibleReadingPlans.toArray(),
    bibleReadings: await db.bibleReadings.toArray(),
    bibleNotes: await db.bibleNotes.toArray(),
    savedVerses: await db.savedVerses.toArray(),
    bibleTranslations: await db.bibleTranslations.toArray(),
    bibleChapters: includeBibleChapters ? await db.bibleChapters.toArray() : [],
    bibleVerseAnnotations: await db.bibleVerseAnnotations.toArray(),
    prayerRequests: await db.prayerRequests.toArray(),
    prayerUpdates: await db.prayerUpdates.toArray(),
    prayerLogs: await db.prayerLogs.toArray(),
    prayerJournalEntries: await db.prayerJournalEntries.toArray(),
    focusSessions: await db.focusSessions.toArray(),
    healthLogs: await db.healthLogs.toArray(),
    stepLogs: await db.stepLogs.toArray(),
    waterLogs: await db.waterLogs.toArray(),
    sleepLogs: await db.sleepLogs.toArray(),
    earnings: await db.earnings.toArray(),
    expenses: await db.expenses.toArray(),
    meals: await db.meals.toArray(),
    screenTimeLogs: await db.screenTimeLogs.toArray(),
    memories: await db.memories.toArray(),
    journalEntries: await db.journalEntries.toArray(),
    gratitudeEntries: await db.gratitudeEntries.toArray(),
    dailyQuotes: await db.dailyQuotes.toArray(),
    achievements: await db.achievements.toArray(),
    notifications: await db.notifications.toArray(),
    calendarEvents: await db.calendarEvents.toArray(),
  };

  const photos: DatabaseBackupPhotos = includePhotos
    ? {
        mealPhotos: await serializePhotos(await db.mealPhotos.toArray()),
        memoryPhotos: await serializePhotos(await db.memoryPhotos.toArray()),
        journalPhotos: await serializePhotos(await db.journalPhotos.toArray()),
      }
    : {
        mealPhotos: [],
        memoryPhotos: [],
        journalPhotos: [],
      };

  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appName: "Together Stronger",
    exportedAt,
    photosIncluded: includePhotos,
    bibleChaptersIncluded: includeBibleChapters,
    settings,
    readerPreferences,
    stores,
    photos,
  };
}

export function downloadDatabaseBackup(
  payload: DatabaseBackupPayloadV2,
): string {
  const dateStamp = payload.exportedAt.slice(0, 10);
  const suffix = payload.photosIncluded ? "full" : "data-only";
  const fileName = `together-stronger-backup-${suffix}-${dateStamp}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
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
