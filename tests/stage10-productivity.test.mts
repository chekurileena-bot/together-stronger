import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import Dexie from "dexie";
import { computeAnalyticsReport } from "../src/features/analytics/logic.ts";
import {
  computeDailyFocusGoalProgress,
  computeFocusPeriodSummary,
  computeSessionElapsedSeconds,
  filterCompletedFocusSessions,
  formatSecondsToHhMmSs,
  resolveSessionStatus,
} from "../src/features/focus/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import { applyBackupImport } from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { CURRENT_DB_VERSION } from "../src/lib/database/migrations.ts";
import { createSessionsRepository } from "../src/lib/database/repositories/sessions.repository.ts";
import { STORE_SCHEMAS_V7 } from "../src/lib/database/schema.ts";

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.has(key) ? (store.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };

  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

installMemoryLocalStorage();

test("Stage 10 timestamp timer supports start, pause, resume, refresh/reopen recovery, duplicate active prevention, and idempotent stop-save", async () => {
  const dbName = `ts-stage10-timer-${Date.now()}`;
  let db = createDatabaseInstance(dbName);
  let sessionsRepo = createSessionsRepository(() => db);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    // 1. Start session at 10:00:00Z
    const started = await sessionsRepo.startFocusSession(
      {
        title: "Java Generics Practice",
        subject: "Java Programming",
        activityType: "Study",
        tags: ["java", "practice"],
        startedAtIso: "2026-12-26T10:00:00.000Z",
        dateIso: "2026-12-26",
      },
      { profileId: "female", visibility: "shared" },
    );
    assert.equal(resolveSessionStatus(started), "running");

    // 7. Duplicate active-session prevention while running
    await assert.rejects(
      () =>
        sessionsRepo.startFocusSession(
          {
            title: "Second Session",
            subject: "Data Structures",
            activityType: "Study",
          },
          { profileId: "female", visibility: "shared" },
        ),
      /already in progress/i,
    );

    // 4. Timestamp elapsed time after 20m 15s (1215 seconds)
    const elapsedRunning = computeSessionElapsedSeconds(
      started,
      Date.parse("2026-12-26T10:20:15.000Z"),
    );
    assert.equal(elapsedRunning, 1215);
    assert.equal(formatSecondsToHhMmSs(elapsedRunning), "00:20:15");

    // 2. Pause at 10:20:15Z -> freezes accumulatedSeconds = 1215
    const paused = await sessionsRepo.pauseFocusSession(
      started.id,
      "2026-12-26T10:20:15.000Z",
      "female",
    );
    assert.equal(resolveSessionStatus(paused), "paused");
    assert.equal(paused.accumulatedSeconds, 1215);

    // Duplicate active-session prevention while paused too
    await assert.rejects(
      () =>
        sessionsRepo.startFocusSession(
          {
            title: "Blocked while paused",
            subject: "Cybersecurity",
            activityType: "Study",
          },
          { profileId: "male", visibility: "shared" },
        ),
      /already in progress/i,
    );

    // 6. Simulate browser refresh while paused -> reopen DB & recover exact frozen seconds
    db.close();
    db = createDatabaseInstance(dbName);
    sessionsRepo = createSessionsRepository(() => db);
    await db.open();
    const recoveredPaused = await sessionsRepo.getActiveFocusSession();
    assert.ok(recoveredPaused);
    assert.equal(resolveSessionStatus(recoveredPaused), "paused");
    assert.equal(
      computeSessionElapsedSeconds(
        recoveredPaused,
        Date.parse("2026-12-26T11:00:00.000Z"),
      ),
      1215,
    );

    // 3. Resume at 10:30:00Z
    const resumed = await sessionsRepo.resumeFocusSession(
      recoveredPaused.id,
      "2026-12-26T10:30:00.000Z",
      "female",
    );
    assert.equal(resolveSessionStatus(resumed), "running");

    // 5. Simulate refresh while running -> reopen DB at 10:40:00Z (+600s -> 1815s total)
    db.close();
    db = createDatabaseInstance(dbName);
    sessionsRepo = createSessionsRepository(() => db);
    await db.open();
    const recoveredRunning = await sessionsRepo.getActiveFocusSession();
    assert.ok(recoveredRunning);
    assert.equal(
      computeSessionElapsedSeconds(
        recoveredRunning,
        Date.parse("2026-12-26T10:40:00.000Z"),
      ),
      1815,
    );

    // 8. Stop and save at 10:40:00Z -> 1815s = 30.25m
    const saved = await sessionsRepo.stopAndSaveFocusSession(
      recoveredRunning.id,
      "2026-12-26T10:40:00.000Z",
      "female",
    );
    assert.equal(resolveSessionStatus(saved), "completed");
    assert.equal(saved.durationSeconds, 1815);
    assert.equal(saved.durationMinutes, 30.25);

    // 9. Duplicate save prevention (idempotent stopAndSaveFocusSession)
    const savedAgain = await sessionsRepo.stopAndSaveFocusSession(
      saved.id,
      "2026-12-26T10:45:00.000Z",
      "female",
    );
    assert.equal(savedAgain.durationSeconds, 1815);
    assert.equal(await db.focusSessions.count(), 1);
    assert.equal(await sessionsRepo.getActiveFocusSession(), null);
  } finally {
    db.close();
    await db.delete();
  }
});

test("Stage 10 supports history filtering, read-only duration on metadata edit, daily goals, weekly/monthly/activity breakdowns, privacy, Analytics, v7->v8 migration, and Backup/Restore", async () => {
  const dbName = `ts-stage10-upgrade-${Date.now()}`;

  // Seed legacy Dexie v7 database with pre-Stage-10 completed focusSession
  const v7Db = new Dexie(dbName);
  v7Db.version(7).stores(STORE_SCHEMAS_V7);
  await v7Db.open();
  await v7Db.table("focusSessions").add({
    id: "legacy-s1",
    sessionType: "study",
    category: "Study",
    subject: "Cybersecurity",
    date: "2026-12-20",
    startedAt: "2026-12-20T09:00:00.000Z",
    durationMinutes: 60,
    createdAt: "2026-12-20T10:00:00.000Z",
    updatedAt: "2026-12-20T10:00:00.000Z",
    createdBy: "female",
    updatedBy: "female",
    visibility: "shared",
    syncStatus: "local",
  });
  v7Db.close();

  const db = createDatabaseInstance(dbName);
  const sessionsRepo = createSessionsRepository(() => db);

  try {
    await db.open();
    assert.equal(db.verno, CURRENT_DB_VERSION);

    const upgradedLegacy = await db.focusSessions.get("legacy-s1");
    assert.ok(upgradedLegacy);
    assert.equal(upgradedLegacy.status, "completed");
    assert.equal(upgradedLegacy.durationSeconds, 3600);
    assert.equal(upgradedLegacy.activityType, "Study");

    // Add Bible Study session on 2026-12-26 (45m = 2700s) + private male Assignment (30m)
    const bibleSess = await sessionsRepo.startFocusSession(
      {
        title: "Bible Study: Romans 8",
        subject: "Romans 8",
        activityType: "Bible Study",
        startedAtIso: "2026-12-26T07:00:00.000Z",
        dateIso: "2026-12-26",
      },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.stopAndSaveFocusSession(
      bibleSess.id,
      "2026-12-26T07:45:00.000Z",
      "female",
    );

    const malePrivate = await sessionsRepo.startFocusSession(
      {
        title: "Blockchain Smart Contracts Lab",
        subject: "Blockchain Development",
        activityType: "Assignment",
        startedAtIso: "2026-12-26T14:00:00.000Z",
        dateIso: "2026-12-26",
      },
      { profileId: "male", visibility: "private" },
    );
    await sessionsRepo.stopAndSaveFocusSession(
      malePrivate.id,
      "2026-12-26T14:30:00.000Z",
      "male",
    );

    // Edit metadata preserves recorded durationMinutes / durationSeconds
    const edited = await sessionsRepo.updateFocusSessionMetadata(
      bibleSess.id,
      { title: "Deep Bible Study: Romans 8", notes: "Focused on grace" },
      "female",
    );
    assert.equal(edited.title, "Deep Bible Study: Romans 8");
    assert.equal(edited.durationSeconds, 2700);
    assert.equal(edited.durationMinutes, 45);

    const allSessions = await db.focusSessions.toArray();

    // 10 & 14. History filtering + privacy
    const femaleBibleHistory = filterCompletedFocusSessions(
      allSessions,
      { activityType: "Bible Study", date: "2026-12-26", query: "romans" },
      "female",
    );
    assert.equal(femaleBibleHistory.length, 1);

    const femaleAllHistory = filterCompletedFocusSessions(allSessions, {}, "female");
    assert.equal(
      femaleAllHistory.some((s) => s.id === malePrivate.id),
      false,
    );

    // 11. Daily goal calculation (goal 90m, female completed 45m -> 50%, 45m remaining)
    const goal = computeDailyFocusGoalProgress(
      allSessions,
      "2026-12-26",
      90,
      "female",
    );
    assert.equal(goal.completedMinutesToday, 45);
    assert.equal(goal.remainingMinutes, 45);
    assert.equal(goal.progressPercent, 50);
    assert.equal(goal.goalCompleted, false);

    // 12 & 13. Weekly, monthly, activity breakdown
    const period = computeFocusPeriodSummary(allSessions, "2026-12-26", "female");
    assert.equal(period.dailyMinutes, 45);
    assert.equal(period.weeklyMinutes, 105); // 60 + 45
    assert.equal(period.monthlyMinutes, 105);
    assert.equal(period.activityBreakdown.length, 2);
    assert.equal(period.subjectBreakdown.length, 2);

    // Analytics integration
    const analytics = computeAnalyticsReport(
      {
        profiles: await db.profiles.toArray(),
        habits: [],
        habitLogs: [],
        tasks: [],
        assignments: [],
        goals: [],
        bibleReadings: [],
        bibleTranslations: [],
        bibleChapters: [],
        bibleVerseAnnotations: [],
        savedVerses: [],
        bibleNotes: [],
        prayerRequests: [],
        prayerUpdates: [],
        prayerLogs: [],
        prayerJournalEntries: [],
        focusSessions: allSessions,
      },
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "study",
        granularity: "daily",
        dailyFocusGoalMinutes: 40,
      },
      "2026-12-26",
      "female",
    );
    assert.equal(analytics.study.focusTimerAvailable, true);
    assert.equal(analytics.study.focusMinutesInRange, 105);
    assert.equal(analytics.study.focusSessionsCount, 2);
    assert.equal(analytics.study.goalCompletionDays, 2); // Dec 20 (60m >= 40m) & Dec 26 (45m >= 40m)
    assert.equal(analytics.study.activityBreakdown.length, 2);
    assert.equal(analytics.study.subjectBreakdown.length, 2);

    // 15. Backup & restore compatibility
    const backup = await exportDatabaseBackup({ includePhotos: false }, db);
    assert.equal(backup.stores.focusSessions.length, 3);
    await sessionsRepo.focusSessions.delete(bibleSess.id);
    assert.equal(await db.focusSessions.count(), 2);

    await applyBackupImport(backup, "replace_all", db);
    assert.equal(await db.focusSessions.count(), 3);
  } finally {
    db.close();
    await db.delete();
  }
});
