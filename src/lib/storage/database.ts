import Dexie, { type EntityTable, type IDType } from "dexie";
import {
  getActiveProfileId,
  getLocalSettings,
  resetLocalSettings,
} from "./local-storage.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
  BibleNoteRecord,
  BibleReadingRecord,
  EarningRecord,
  ExpenseRecord,
  FavoriteQuoteRecord,
  GratitudeEntryRecord,
  HabitCompletionRecord,
  HabitRecord,
  JournalEntryRecord,
  LocalProfileId,
  MealRecord,
  MemoryRecord,
  MonthlyGoalRecord,
  PhotoRecord,
  PrayerRequestRecord,
  ScreenTimeLogRecord,
  StepLogRecord,
  StorageUsageInfo,
  StudySessionRecord,
  SyncMetadata,
  TaskRecord,
  WaterLogRecord,
} from "./storage-types";

export const LOCAL_DB_NAME = "together-stronger-local-db";
const HIGH_USAGE_BYTES_WARNING = 50 * 1024 * 1024; // 50 MB local warning threshold

export class TogetherStrongerDatabase extends Dexie {
  habits!: EntityTable<HabitRecord, "id">;
  habitCompletions!: EntityTable<HabitCompletionRecord, "id">;
  tasks!: EntityTable<TaskRecord, "id">;
  assignments!: EntityTable<AssignmentRecord, "id">;
  monthlyGoals!: EntityTable<MonthlyGoalRecord, "id">;
  bibleReadings!: EntityTable<BibleReadingRecord, "id">;
  bibleNotes!: EntityTable<BibleNoteRecord, "id">;
  prayerRequests!: EntityTable<PrayerRequestRecord, "id">;
  studySessions!: EntityTable<StudySessionRecord, "id">;
  stepLogs!: EntityTable<StepLogRecord, "id">;
  waterLogs!: EntityTable<WaterLogRecord, "id">;
  screenTimeLogs!: EntityTable<ScreenTimeLogRecord, "id">;
  earnings!: EntityTable<EarningRecord, "id">;
  expenses!: EntityTable<ExpenseRecord, "id">;
  meals!: EntityTable<MealRecord, "id">;
  memories!: EntityTable<MemoryRecord, "id">;
  journalEntries!: EntityTable<JournalEntryRecord, "id">;
  gratitudeEntries!: EntityTable<GratitudeEntryRecord, "id">;
  favoriteQuotes!: EntityTable<FavoriteQuoteRecord, "id">;
  achievements!: EntityTable<AchievementRecord, "id">;
  photos!: EntityTable<PhotoRecord, "id">;

  constructor(name = LOCAL_DB_NAME) {
    super(name);
    this.version(1).stores({
      habits: "id, createdBy, updatedAt, archived",
      habitCompletions: "id, habitId, completedDate, [habitId+completedDate], createdBy",
      tasks: "id, dueDate, completed, priority, assignedTo, createdBy, updatedAt",
      assignments: "id, dueDate, status, course, createdBy, updatedAt",
      monthlyGoals: "id, month, completed, createdBy, updatedAt",
      bibleReadings: "id, date, book, createdBy, updatedAt",
      bibleNotes: "id, passage, createdBy, updatedAt",
      prayerRequests: "id, answered, createdBy, updatedAt",
      studySessions: "id, subject, startedAt, createdBy, updatedAt",
      stepLogs: "id, date, createdBy, [date+createdBy]",
      waterLogs: "id, date, createdBy, [date+createdBy]",
      screenTimeLogs: "id, date, createdBy, [date+createdBy]",
      earnings: "id, date, source, createdBy, updatedAt",
      expenses: "id, date, category, createdBy, updatedAt",
      meals: "id, date, mealType, createdBy, updatedAt",
      memories: "id, date, createdBy, updatedAt",
      journalEntries: "id, date, createdBy, updatedAt",
      gratitudeEntries: "id, date, createdBy, updatedAt",
      favoriteQuotes: "id, createdBy, updatedAt",
      achievements: "id, code, unlockedAt, createdBy",
      photos: "id, entityType, entityId, [entityType+entityId], createdBy, createdAt",
    });
  }
}

let sharedDbInstance: TogetherStrongerDatabase | null = null;

export function createLocalDbInstance(
  name = LOCAL_DB_NAME,
): TogetherStrongerDatabase {
  return new TogetherStrongerDatabase(name);
}

/**
 * Returns the shared browser IndexedDB instance.
 */
export function getLocalDb(): TogetherStrongerDatabase {
  if (!sharedDbInstance) {
    sharedDbInstance = createLocalDbInstance();
  }
  return sharedDbInstance;
}

export function resetSharedDbInstanceRef(): void {
  sharedDbInstance = null;
}

export function buildNewSyncMetadata(
  profileId: LocalProfileId = getActiveProfileId(),
): SyncMetadata {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return {
    id,
    createdBy: profileId,
    updatedBy: profileId,
    createdAt: now,
    updatedAt: now,
    syncStatus: "local",
  };
}

export type NewEntityInput<T extends SyncMetadata> = Omit<
  T,
  keyof SyncMetadata
>;
export type UpdateEntityInput<T extends SyncMetadata> = Partial<
  Omit<T, keyof SyncMetadata>
>;

export interface EntityRepository<T extends SyncMetadata> {
  listAll(): Promise<T[]>;
  getById(id: string): Promise<T | undefined>;
  create(input: NewEntityInput<T>, profileId?: LocalProfileId): Promise<T>;
  update(
    id: string,
    patch: UpdateEntityInput<T>,
    profileId?: LocalProfileId,
  ): Promise<T>;
  remove(id: string): Promise<void>;
}

/**
 * Creates a reusable CRUD repository backed by an IndexedDB Dexie table.
 */
export function createEntityRepository<T extends SyncMetadata>(
  selectTable: (db: TogetherStrongerDatabase) => EntityTable<T, "id">,
  dbProvider: () => TogetherStrongerDatabase = getLocalDb,
): EntityRepository<T> {
  return {
    async listAll(): Promise<T[]> {
      const table = selectTable(dbProvider());
      return table.orderBy("updatedAt").reverse().toArray();
    },

    async getById(id: string): Promise<T | undefined> {
      const table = selectTable(dbProvider());
      return table.get(id as IDType<T, "id">);
    },

    async create(
      input: NewEntityInput<T>,
      profileId = getActiveProfileId(),
    ): Promise<T> {
      const table = selectTable(dbProvider());
      const record = {
        ...input,
        ...buildNewSyncMetadata(profileId),
      } as T;
      await table.add(record);
      return record;
    },

    async update(
      id: string,
      patch: UpdateEntityInput<T>,
      profileId = getActiveProfileId(),
    ): Promise<T> {
      const table = selectTable(dbProvider());
      const existing = await table.get(id as IDType<T, "id">);
      if (!existing) {
        throw new Error("Record not found.");
      }

      const updated = {
        ...existing,
        ...patch,
        id: existing.id,
        createdBy: existing.createdBy,
        createdAt: existing.createdAt,
        updatedBy: profileId,
        updatedAt: new Date().toISOString(),
        syncStatus: "local",
      } as T;

      await table.put(updated);
      return updated;
    },

    async remove(id: string): Promise<void> {
      const table = selectTable(dbProvider());
      await table.delete(id as IDType<T, "id">);
    },
  };
}

export async function clearAllLocalDatabaseData(
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }
  });
}

export async function resetApplicationStorage(
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<void> {
  await clearAllLocalDatabaseData(db);
  resetLocalSettings();
}

export async function getStorageUsageInfo(
  db: TogetherStrongerDatabase = getLocalDb(),
): Promise<StorageUsageInfo> {
  const settings = getLocalSettings();

  let totalRecords = 0;
  for (const table of db.tables) {
    totalRecords += await table.count();
  }

  const photos = await db.photos.toArray();
  const photoCount = photos.length;
  const photoBytes = photos.reduce(
    (sum, item) => sum + (item.compressedBytes || item.blob?.size || 0),
    0,
  );

  let supported = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let percentUsed: number | null = null;

  if (
    typeof navigator !== "undefined" &&
    navigator.storage &&
    typeof navigator.storage.estimate === "function"
  ) {
    try {
      const estimate = await navigator.storage.estimate();
      supported = true;
      usageBytes = typeof estimate.usage === "number" ? estimate.usage : null;
      quotaBytes = typeof estimate.quota === "number" ? estimate.quota : null;
      if (usageBytes !== null && quotaBytes && quotaBytes > 0) {
        percentUsed = Math.round((usageBytes / quotaBytes) * 1000) / 10;
      }
    } catch {
      supported = false;
    }
  }

  let isWarning = false;
  let warningReason: string | null = null;

  if (
    percentUsed !== null &&
    percentUsed >= settings.storageWarningThresholdPercent
  ) {
    isWarning = true;
    warningReason = `Browser storage is ${percentUsed}% full. Consider exporting a JSON backup and pruning old photos.`;
  } else if (
    (usageBytes !== null && usageBytes >= HIGH_USAGE_BYTES_WARNING) ||
    photoBytes >= HIGH_USAGE_BYTES_WARNING
  ) {
    isWarning = true;
    warningReason =
      "Stored photos and records exceed 50 MB on this device. Export a backup regularly.";
  }

  return {
    supported,
    usageBytes,
    quotaBytes,
    percentUsed,
    photoCount,
    photoBytes,
    totalRecords,
    isWarning,
    warningReason,
  };
}
