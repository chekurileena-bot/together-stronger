import Dexie, { type EntityTable } from "dexie";
import { applyDatabaseMigrations } from "./migrations.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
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
} from "./schema.ts";

export const PRIMARY_DB_NAME = "together-stronger-indexeddb";

export class TogetherStrongerDb extends Dexie {
  profiles!: EntityTable<ProfileRecord, "id">;
  habits!: EntityTable<HabitRecord, "id">;
  habitLogs!: EntityTable<HabitLogRecord, "id">;
  tasks!: EntityTable<TaskRecord, "id">;
  assignments!: EntityTable<AssignmentRecord, "id">;
  goals!: EntityTable<GoalRecord, "id">;
  goalProgress!: EntityTable<GoalProgressRecord, "id">;
  bibleReadingPlans!: EntityTable<BibleReadingPlanRecord, "id">;
  bibleReadings!: EntityTable<BibleReadingRecord, "id">;
  bibleNotes!: EntityTable<BibleNoteRecord, "id">;
  savedVerses!: EntityTable<SavedVerseRecord, "id">;
  bibleTranslations!: EntityTable<BibleTranslationRecord, "id">;
  bibleChapters!: EntityTable<BibleChapterRecord, "id">;
  bibleVerseAnnotations!: EntityTable<BibleVerseAnnotationRecord, "id">;
  prayerRequests!: EntityTable<PrayerRequestRecord, "id">;
  prayerUpdates!: EntityTable<PrayerUpdateRecord, "id">;
  prayerLogs!: EntityTable<PrayerLogRecord, "id">;
  prayerJournalEntries!: EntityTable<PrayerJournalEntryRecord, "id">;
  focusSessions!: EntityTable<FocusSessionRecord, "id">;
  healthLogs!: EntityTable<HealthLogRecord, "id">;
  stepLogs!: EntityTable<StepLogRecord, "id">;
  waterLogs!: EntityTable<WaterLogRecord, "id">;
  sleepLogs!: EntityTable<SleepLogRecord, "id">;
  earnings!: EntityTable<EarningRecord, "id">;
  expenses!: EntityTable<ExpenseRecord, "id">;
  meals!: EntityTable<MealRecord, "id">;
  mealPhotos!: EntityTable<MealPhotoRecord, "id">;
  screenTimeLogs!: EntityTable<ScreenTimeLogRecord, "id">;
  memories!: EntityTable<MemoryRecord, "id">;
  memoryPhotos!: EntityTable<MemoryPhotoRecord, "id">;
  journalEntries!: EntityTable<JournalEntryRecord, "id">;
  journalPhotos!: EntityTable<JournalPhotoRecord, "id">;
  gratitudeEntries!: EntityTable<GratitudeEntryRecord, "id">;
  dailyQuotes!: EntityTable<DailyQuoteRecord, "id">;
  achievements!: EntityTable<AchievementRecord, "id">;
  notifications!: EntityTable<NotificationRecord, "id">;
  calendarEvents!: EntityTable<CalendarEventRecord, "id">;

  constructor(name = PRIMARY_DB_NAME) {
    super(name);
    applyDatabaseMigrations(this);
  }
}

let singletonDb: TogetherStrongerDb | null = null;

export function createDatabaseInstance(
  name = PRIMARY_DB_NAME,
): TogetherStrongerDb {
  return new TogetherStrongerDb(name);
}

/**
 * Returns the centralized IndexedDB database service instance.
 */
export function getDatabase(): TogetherStrongerDb {
  if (!singletonDb) {
    singletonDb = createDatabaseInstance();
  }
  return singletonDb;
}

export function resetDatabaseSingleton(): void {
  if (singletonDb) {
    singletonDb.close();
    singletonDb = null;
  }
}
