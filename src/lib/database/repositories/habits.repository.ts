import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  HabitLogRecord,
  HabitRecord,
  ProfileId,
  RecordVisibility,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  readStoredActiveProfileId,
} from "./base.repository.ts";

export function createHabitsRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const habits = createDomainRepository<HabitRecord>(
    {
      selectTable: (db) => db.habits,
      searchFields: ["title", "description", "category"],
    },
    dbProvider,
  );

  const habitLogs = createDomainRepository<HabitLogRecord>(
    {
      selectTable: (db) => db.habitLogs,
      searchFields: ["notes"],
      dateField: "date",
    },
    dbProvider,
  );

  async function findLogsForHabitDateProfile(
    db: TogetherStrongerDb,
    habitId: string,
    date: string,
    profileId: ProfileId,
  ): Promise<HabitLogRecord[]> {
    const cleanDate = date.slice(0, 10);
    return db.habitLogs
      .where("[habitId+date]")
      .equals([habitId, cleanDate])
      .filter((log) => log.createdBy === profileId)
      .toArray();
  }

  return {
    habits,
    habitLogs,

    /**
     * Toggles habit completion for a specific date and profile inside a Dexie transaction.
     * Prevents duplicate logs for the same (habitId, date, profileId).
     */
    async toggleHabitLog(
      habitId: string,
      date: string,
      options: {
        profileId?: ProfileId;
        visibility?: RecordVisibility;
        notes?: string;
      } = {},
    ): Promise<{ completed: boolean; log?: HabitLogRecord }> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const cleanDate = date.slice(0, 10);

      return db.transaction("rw", db.habits, db.habitLogs, async () => {
        const habit = await db.habits.get(habitId);
        if (!habit) {
          throw new Error("Habit not found.");
        }

        const matches = await findLogsForHabitDateProfile(
          db,
          habitId,
          cleanDate,
          profileId,
        );

        if (matches.length > 0) {
          await db.habitLogs.bulkDelete(matches.map((m) => m.id));
          return { completed: false };
        }

        const now = new Date().toISOString();
        const log: HabitLogRecord = {
          id: generateRecordId(),
          habitId,
          date: cleanDate,
          completed: true,
          notes: options.notes?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility: options.visibility ?? habit.visibility,
          syncStatus: "local",
        };
        await db.habitLogs.add(log);
        return { completed: true, log };
      });
    },

    /**
     * Idempotently sets habit completion for a date without creating duplicate logs.
     */
    async setHabitCompletion(
      habitId: string,
      date: string,
      completed: boolean,
      options: {
        profileId?: ProfileId;
        visibility?: RecordVisibility;
        notes?: string;
      } = {},
    ): Promise<{ completed: boolean; log?: HabitLogRecord }> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const cleanDate = date.slice(0, 10);

      return db.transaction("rw", db.habits, db.habitLogs, async () => {
        const habit = await db.habits.get(habitId);
        if (!habit) {
          throw new Error("Habit not found.");
        }

        const matches = await findLogsForHabitDateProfile(
          db,
          habitId,
          cleanDate,
          profileId,
        );

        if (!completed) {
          if (matches.length > 0) {
            await db.habitLogs.bulkDelete(matches.map((m) => m.id));
          }
          return { completed: false };
        }

        const now = new Date().toISOString();
        if (matches.length > 0) {
          // Keep the first log, clean up any stray duplicates, and update notes
          const [primary, ...extras] = matches;
          if (extras.length > 0) {
            await db.habitLogs.bulkDelete(extras.map((e) => e.id));
          }
          const updated: HabitLogRecord = {
            ...primary,
            completed: true,
            notes:
              options.notes !== undefined
                ? options.notes.trim() || undefined
                : primary.notes,
            updatedAt: now,
            updatedBy: profileId,
            syncStatus: "local",
          };
          await db.habitLogs.put(updated);
          return { completed: true, log: updated };
        }

        const log: HabitLogRecord = {
          id: generateRecordId(),
          habitId,
          date: cleanDate,
          completed: true,
          notes: options.notes?.trim() || undefined,
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility: options.visibility ?? habit.visibility,
          syncStatus: "local",
        };
        await db.habitLogs.add(log);
        return { completed: true, log };
      });
    },

    async setHabitArchived(
      habitId: string,
      archived: boolean,
      profileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<HabitRecord> {
      return habits.update(habitId, { archived }, profileId);
    },

    async deleteHabitWithLogs(habitId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction("rw", db.habits, db.habitLogs, async () => {
        await db.habitLogs.where("habitId").equals(habitId).delete();
        await db.habits.delete(habitId);
      });
    },
  };
}

export const habitsRepository = createHabitsRepository();
