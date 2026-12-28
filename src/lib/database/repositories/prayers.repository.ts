import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  PrayerJournalEntryRecord,
  PrayerLogRecord,
  PrayerRequestRecord,
  PrayerStatus,
  PrayerUpdateRecord,
  ProfileId,
  RecordVisibility,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  readStoredActiveProfileId,
} from "./base.repository.ts";

export interface SetDailyPrayerLogOptions {
  profileId?: ProfileId;
  scopeKey?: string;
  prayerRequestId?: string | null;
  durationMinutes?: number;
  notes?: string;
  visibility?: RecordVisibility;
  assignedTo?: ProfileId | "both";
}

export function createPrayersRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const prayerRequests = createDomainRepository<PrayerRequestRecord>(
    {
      selectTable: (db) => db.prayerRequests,
      searchFields: ["title", "details", "category", "testimony"],
      dateField: "createdDate",
    },
    dbProvider,
  );

  const prayerUpdates = createDomainRepository<PrayerUpdateRecord>(
    {
      selectTable: (db) => db.prayerUpdates,
      searchFields: ["note"],
      dateField: "date",
    },
    dbProvider,
  );

  const prayerLogs = createDomainRepository<PrayerLogRecord>(
    {
      selectTable: (db) => db.prayerLogs,
      searchFields: ["notes"],
      dateField: "date",
    },
    dbProvider,
  );

  const prayerJournalEntries =
    createDomainRepository<PrayerJournalEntryRecord>(
      {
        selectTable: (db) => db.prayerJournalEntries,
        searchFields: ["title", "content", "category", "tags"],
        dateField: "date",
      },
      dbProvider,
    );

  return {
    prayerRequests,
    prayerUpdates,
    prayerLogs,
    prayerJournalEntries,

    /**
     * Atomically records a prayer update and optionally marks the prayer as answered.
     */
    async addPrayerUpdate(
      prayerRequestId: string,
      note: string,
      marksAnswered = false,
      date = new Date().toISOString().slice(0, 10),
      profileId: ProfileId = readStoredActiveProfileId(),
      testimony?: string,
    ): Promise<{ prayer: PrayerRequestRecord; update: PrayerUpdateRecord }> {
      const db = dbProvider();
      return db.transaction(
        "rw",
        db.prayerRequests,
        db.prayerUpdates,
        async () => {
          const prayer = await db.prayerRequests.get(prayerRequestId);
          if (!prayer) {
            throw new Error("Prayer request not found.");
          }

          const now = new Date().toISOString();
          const update: PrayerUpdateRecord = {
            id: generateRecordId(),
            prayerRequestId,
            date,
            note,
            marksAnswered,
            createdAt: now,
            updatedAt: now,
            createdBy: profileId,
            updatedBy: profileId,
            visibility: prayer.visibility,
            syncStatus: "local",
          };
          await db.prayerUpdates.add(update);

          const nextAnswered = marksAnswered ? true : prayer.answered;
          const nextStatus: PrayerStatus = marksAnswered
            ? "answered"
            : (prayer.status ?? (nextAnswered ? "answered" : "active"));

          const updatedPrayer: PrayerRequestRecord = {
            ...prayer,
            answered: nextAnswered,
            status: nextStatus,
            answeredAt: marksAnswered ? date : prayer.answeredAt,
            testimony:
              testimony !== undefined
                ? testimony
                : marksAnswered && !prayer.testimony
                  ? note
                  : prayer.testimony,
            updatedAt: now,
            updatedBy: profileId,
            syncStatus: "local",
          };
          await db.prayerRequests.put(updatedPrayer);

          return { prayer: updatedPrayer, update };
        },
      );
    },

    /**
     * Reopens an answered or archived prayer back to active status cleanly with a timeline note.
     */
    async reopenPrayer(
      prayerRequestId: string,
      note = "Reopened for continued prayer.",
      date = new Date().toISOString().slice(0, 10),
      profileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<{ prayer: PrayerRequestRecord; update: PrayerUpdateRecord }> {
      const db = dbProvider();
      return db.transaction(
        "rw",
        db.prayerRequests,
        db.prayerUpdates,
        async () => {
          const prayer = await db.prayerRequests.get(prayerRequestId);
          if (!prayer) {
            throw new Error("Prayer request not found.");
          }

          const now = new Date().toISOString();
          const update: PrayerUpdateRecord = {
            id: generateRecordId(),
            prayerRequestId,
            date,
            note,
            marksAnswered: false,
            createdAt: now,
            updatedAt: now,
            createdBy: profileId,
            updatedBy: profileId,
            visibility: prayer.visibility,
            syncStatus: "local",
          };
          await db.prayerUpdates.add(update);

          const updatedPrayer: PrayerRequestRecord = {
            ...prayer,
            answered: false,
            status: "active",
            answeredAt: null,
            updatedAt: now,
            updatedBy: profileId,
            syncStatus: "local",
          };
          await db.prayerRequests.put(updatedPrayer);

          return { prayer: updatedPrayer, update };
        },
      );
    },

    /**
     * Creates, updates, or reopens a daily prayer log without creating duplicate records
     * for the same scopeKey + date + profileId.
     */
    async setDailyPrayerLog(
      date: string,
      completed: boolean,
      options: SetDailyPrayerLogOptions = {},
    ): Promise<PrayerLogRecord> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const scopeKey =
        options.scopeKey ?? options.prayerRequestId ?? "daily";
      const cleanDate = date.slice(0, 10);

      return db.transaction("rw", db.prayerLogs, async () => {
        const matches = await db.prayerLogs
          .where("[scopeKey+date+createdBy]")
          .equals([scopeKey, cleanDate, profileId])
          .toArray();

        const now = new Date().toISOString();
        const existing = matches[0];

        // Deduplicate defensively if any legacy extra entries exist
        if (matches.length > 1) {
          await db.prayerLogs.bulkDelete(matches.slice(1).map((r) => r.id));
        }

        const record: PrayerLogRecord = {
          id: existing?.id ?? `${scopeKey}:${cleanDate}:${profileId}`,
          date: cleanDate,
          scopeKey,
          prayerRequestId: options.prayerRequestId ?? existing?.prayerRequestId ?? null,
          completed,
          completedAt: completed ? existing?.completedAt ?? now : null,
          durationMinutes:
            options.durationMinutes ?? existing?.durationMinutes ?? 10,
          notes:
            options.notes !== undefined
              ? options.notes
              : (existing?.notes ?? ""),
          assignedTo: options.assignedTo ?? existing?.assignedTo ?? profileId,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
          createdBy: existing?.createdBy ?? profileId,
          updatedBy: profileId,
          visibility: options.visibility ?? existing?.visibility ?? "shared",
          syncStatus: "local",
        };

        await db.prayerLogs.put(record);
        return record;
      });
    },

    /**
     * Deletes a prayer request, all its updates & prayer logs, and unlinks any journal entries.
     */
    async deletePrayerWithUpdates(prayerRequestId: string): Promise<void> {
      const db = dbProvider();
      const now = new Date().toISOString();
      await db.transaction(
        "rw",
        db.prayerRequests,
        db.prayerUpdates,
        db.prayerLogs,
        db.prayerJournalEntries,
        async () => {
          await db.prayerUpdates
            .where("prayerRequestId")
            .equals(prayerRequestId)
            .delete();
          await db.prayerLogs
            .where("prayerRequestId")
            .equals(prayerRequestId)
            .delete();
          const linkedJournals = await db.prayerJournalEntries
            .where("linkedPrayerId")
            .equals(prayerRequestId)
            .toArray();
          for (const entry of linkedJournals) {
            await db.prayerJournalEntries.put({
              ...entry,
              linkedPrayerId: null,
              updatedAt: now,
            });
          }
          await db.prayerRequests.delete(prayerRequestId);
        },
      );
    },
  };
}

export const prayersRepository = createPrayersRepository();
