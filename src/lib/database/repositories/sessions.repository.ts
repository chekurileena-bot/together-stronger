import {
  activityTypeToSessionType,
  computeSessionElapsedSeconds,
  getFocusLocalDateIso,
  resolveSessionStatus,
} from "../../../features/focus/logic.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  FocusActivityType,
  FocusSessionRecord,
  HealthLogRecord,
  ProfileId,
  RecordVisibility,
  ScreenTimeLogRecord,
  SleepLogRecord,
  StepLogRecord,
  WaterLogRecord,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  readStoredActiveProfileId,
} from "./base.repository.ts";

export interface StartFocusSessionInput {
  title: string;
  subject: string;
  activityType: FocusActivityType;
  notes?: string;
  tags?: string[];
  assignedTo?: ProfileId | "both";
  startedAtIso?: string;
  dateIso?: string;
}

export function createSessionsRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const focusSessions = createDomainRepository<FocusSessionRecord>(
    {
      selectTable: (db) => db.focusSessions,
      searchFields: ["title", "subject", "notes", "category", "activityType"],
      dateField: "date",
    },
    dbProvider,
  );

  const healthLogs = createDomainRepository<HealthLogRecord>(
    {
      selectTable: (db) => db.healthLogs,
      searchFields: ["metricName", "notes", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  const stepLogs = createDomainRepository<StepLogRecord>(
    {
      selectTable: (db) => db.stepLogs,
      dateField: "date",
    },
    dbProvider,
  );

  const waterLogs = createDomainRepository<WaterLogRecord>(
    {
      selectTable: (db) => db.waterLogs,
      dateField: "date",
    },
    dbProvider,
  );

  const sleepLogs = createDomainRepository<SleepLogRecord>(
    {
      selectTable: (db) => db.sleepLogs,
      searchFields: ["notes", "quality"],
      dateField: "date",
    },
    dbProvider,
  );

  const screenTimeLogs = createDomainRepository<ScreenTimeLogRecord>(
    {
      selectTable: (db) => db.screenTimeLogs,
      searchFields: ["category"],
      dateField: "date",
    },
    dbProvider,
  );

  return {
    focusSessions,
    healthLogs,
    stepLogs,
    waterLogs,
    sleepLogs,
    screenTimeLogs,

    /**
     * Returns the current in-progress (`running` or `paused`) focus session, if any.
     */
    async getActiveFocusSession(): Promise<FocusSessionRecord | null> {
      const rows = await dbProvider().focusSessions.toArray();
      return (
        rows.find((s) => {
          const st = resolveSessionStatus(s);
          return st === "running" || st === "paused";
        }) ?? null
      );
    },

    /**
     * Atomically starts a new focus session, preventing duplicate running or paused sessions.
     */
    async startFocusSession(
      input: StartFocusSessionInput,
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<FocusSessionRecord> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? "shared";
      const startedAtIso = input.startedAtIso ?? new Date().toISOString();
      const dateIso =
        input.dateIso ??
        getFocusLocalDateIso(new Date(startedAtIso));

      return db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.toArray();
        const active = existing.find((s) => {
          const st = resolveSessionStatus(s);
          return st === "running" || st === "paused";
        });
        if (active) {
          throw new Error(
            "An active or paused focus session is already in progress. Please pause, resume, or stop it first.",
          );
        }

        const cleanTitle =
          input.title.trim() || input.subject.trim() || `${input.activityType} Session`;
        const cleanSubject = input.subject.trim() || cleanTitle;

        const record: FocusSessionRecord = {
          id: generateRecordId(),
          title: cleanTitle,
          activityType: input.activityType,
          sessionType: activityTypeToSessionType(input.activityType),
          category: input.activityType,
          subject: cleanSubject,
          date: dateIso,
          startedAt: startedAtIso,
          endedAt: null,
          lastResumedAt: startedAtIso,
          accumulatedSeconds: 0,
          durationSeconds: 0,
          durationMinutes: 0,
          status: "running",
          assignedTo: input.assignedTo ?? profileId,
          tags: input.tags ?? [],
          notes: input.notes?.trim() || undefined,
          createdAt: startedAtIso,
          updatedAt: startedAtIso,
          createdBy: profileId,
          updatedBy: profileId,
          visibility,
          syncStatus: "local",
        };
        await db.focusSessions.add(record);
        return record;
      });
    },

    /**
     * Pauses a running session and freezes accumulated elapsed seconds cleanly in IndexedDB.
     */
    async pauseFocusSession(
      sessionId: string,
      nowIso: string = new Date().toISOString(),
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<FocusSessionRecord> {
      const db = dbProvider();
      return db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.get(sessionId);
        if (!existing) throw new Error("Focus session not found.");
        if (resolveSessionStatus(existing) === "completed") {
          throw new Error("Completed focus sessions cannot be paused.");
        }
        if (resolveSessionStatus(existing) === "paused") {
          return existing;
        }

        const elapsedSeconds = computeSessionElapsedSeconds(
          existing,
          Date.parse(nowIso),
        );
        const updated: FocusSessionRecord = {
          ...existing,
          status: "paused",
          accumulatedSeconds: elapsedSeconds,
          durationSeconds: elapsedSeconds,
          durationMinutes: Number((elapsedSeconds / 60).toFixed(2)),
          lastResumedAt: null,
          updatedAt: nowIso,
          updatedBy: actorProfileId,
          syncStatus: "local",
        };
        await db.focusSessions.put(updated);
        return updated;
      });
    },

    /**
     * Resumes a paused session by recording the new segment's `lastResumedAt` timestamp.
     */
    async resumeFocusSession(
      sessionId: string,
      nowIso: string = new Date().toISOString(),
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<FocusSessionRecord> {
      const db = dbProvider();
      return db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.get(sessionId);
        if (!existing) throw new Error("Focus session not found.");
        if (resolveSessionStatus(existing) === "completed") {
          throw new Error("Completed focus sessions cannot be resumed.");
        }
        if (resolveSessionStatus(existing) === "running") {
          return existing;
        }

        const updated: FocusSessionRecord = {
          ...existing,
          status: "running",
          lastResumedAt: nowIso,
          updatedAt: nowIso,
          updatedBy: actorProfileId,
          syncStatus: "local",
        };
        await db.focusSessions.put(updated);
        return updated;
      });
    },

    /**
     * Atomically stops and finalizes a running/paused session. Idempotent so
     * repeat calls never create duplicate completed saves or double-count duration.
     */
    async stopAndSaveFocusSession(
      sessionId: string,
      nowIso: string = new Date().toISOString(),
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<FocusSessionRecord> {
      const db = dbProvider();
      return db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.get(sessionId);
        if (!existing) throw new Error("Focus session not found.");
        if (resolveSessionStatus(existing) === "completed") {
          return existing;
        }

        const finalSeconds = computeSessionElapsedSeconds(
          existing,
          Date.parse(nowIso),
        );
        const updated: FocusSessionRecord = {
          ...existing,
          status: "completed",
          endedAt: nowIso,
          lastResumedAt: null,
          accumulatedSeconds: finalSeconds,
          durationSeconds: finalSeconds,
          durationMinutes: Number((finalSeconds / 60).toFixed(2)),
          updatedAt: nowIso,
          updatedBy: actorProfileId,
          syncStatus: "local",
        };
        await db.focusSessions.put(updated);
        return updated;
      });
    },

    /**
     * Cancels (deletes) an in-progress running/paused focus session without saving it to history.
     */
    async cancelFocusSession(sessionId: string): Promise<void> {
      const db = dbProvider();
      await db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.get(sessionId);
        if (!existing) return;
        await db.focusSessions.delete(sessionId);
      });
    },

    /**
     * Edits only descriptive metadata (`title`, `notes`, `subject`, `tags`, `visibility`)
     * while preserving exact recorded timer timestamps and duration.
     */
    async updateFocusSessionMetadata(
      sessionId: string,
      patch: {
        title?: string;
        subject?: string;
        notes?: string;
        tags?: string[];
        visibility?: RecordVisibility;
      },
      actorProfileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<FocusSessionRecord> {
      const db = dbProvider();
      return db.transaction("rw", db.focusSessions, async () => {
        const existing = await db.focusSessions.get(sessionId);
        if (!existing) throw new Error("Focus session not found.");

        const updated: FocusSessionRecord = {
          ...existing,
          title:
            patch.title !== undefined
              ? patch.title.trim() || existing.title
              : existing.title,
          subject:
            patch.subject !== undefined
              ? patch.subject.trim() || existing.subject
              : existing.subject,
          notes:
            patch.notes !== undefined
              ? patch.notes.trim() || undefined
              : existing.notes,
          tags: patch.tags !== undefined ? patch.tags : existing.tags,
          visibility:
            patch.visibility !== undefined
              ? patch.visibility
              : existing.visibility,
          updatedAt: new Date().toISOString(),
          updatedBy: actorProfileId,
          syncStatus: "local",
        };
        await db.focusSessions.put(updated);
        return updated;
      });
    },
  };
}

export const sessionsRepository = createSessionsRepository();
