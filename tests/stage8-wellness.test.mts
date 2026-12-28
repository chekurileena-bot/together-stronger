import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import { computeAnalyticsReport } from "../src/features/analytics/logic.ts";
import {
  calculateSleepDurationHours,
  computeWellnessSummary,
} from "../src/features/wellness/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import { applyBackupImport } from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createSessionsRepository } from "../src/lib/database/repositories/sessions.repository.ts";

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

test("Wellness empty state returns clean zeroes and optional weight state", () => {
  const summary = computeWellnessSummary({
    stepLogs: [],
    waterLogs: [],
    sleepLogs: [],
    healthLogs: [],
    selectedDate: "2026-12-26",
    todayIso: "2026-12-26",
    viewerProfileId: "female",
  });

  assert.equal(summary.steps.todaySteps, 0);
  assert.equal(summary.steps.averageDailySteps, 0);
  assert.equal(summary.steps.highestDay, null);
  assert.equal(summary.steps.lowestDay, null);
  assert.equal(summary.water.todayMl, 0);
  assert.equal(summary.water.remainingMl, 2500);
  assert.equal(summary.sleep.todayHours, 0);
  assert.equal(summary.sleep.weeklyAverageHours, 0);
  assert.equal(summary.weight.latestRecord, null);
  assert.equal(summary.overall.dailyWellnessPercent, 0);
});

test("Sleep duration calculator handles both same-day naps and overnight sessions", () => {
  assert.equal(calculateSleepDurationHours("23:15", "06:45"), 7.5);
  assert.equal(calculateSleepDurationHours("22:30", "07:00"), 8.5);
  assert.equal(calculateSleepDurationHours("00:15", "07:15"), 7);
  assert.equal(calculateSleepDurationHours("14:00", "15:30"), 1.5);
  assert.equal(calculateSleepDurationHours("invalid", "07:00"), 0);
});

test("Stage 8 supports Steps CRUD, Water quick-adds & remaining goals, Overnight Sleep, Weight trends, Date/Profile filtering, Analytics, and Backup/Restore", async () => {
  const dbName = `ts-stage8-wellness-${Date.now()}`;
  const db = createDatabaseInstance(dbName);
  const sessionsRepo = createSessionsRepository(() => db);

  try {
    await db.open();

    // 1. Steps CRUD & extremes
    const s1 = await sessionsRepo.stepLogs.create(
      { date: "2026-12-24", steps: 4500, goalSteps: 8000, notes: "Rainy day" },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.stepLogs.create(
      { date: "2026-12-26", steps: 9600, goalSteps: 8000, notes: "Park walk" },
      { profileId: "female", visibility: "shared" },
    );
    // Private male entry
    await sessionsRepo.stepLogs.create(
      { date: "2026-12-26", steps: 7000, goalSteps: 8000 },
      { profileId: "male", visibility: "private" },
    );

    await sessionsRepo.stepLogs.update(
      s1.id,
      { steps: 5000 },
      "female",
    );

    // 2. Water quick-adds (150, 250, 500 ml) + custom goal
    const w150 = await sessionsRepo.waterLogs.create(
      { date: "2026-12-26", milliliters: 150, goalMilliliters: 2000 },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.waterLogs.create(
      { date: "2026-12-26", milliliters: 250, goalMilliliters: 2000 },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.waterLogs.create(
      { date: "2026-12-26", milliliters: 500, goalMilliliters: 2000 },
      { profileId: "female", visibility: "shared" },
    );
    // Update + delete check
    await sessionsRepo.waterLogs.update(w150.id, { milliliters: 200 }, "female");

    // 3. Sleep logs (overnight)
    await sessionsRepo.sleepLogs.create(
      {
        date: "2026-12-25",
        startTime: "23:30",
        wakeTime: "06:30",
        hours: calculateSleepDurationHours("23:30", "06:30"),
        quality: "good",
      },
      { profileId: "female", visibility: "shared" },
    );
    await sessionsRepo.sleepLogs.create(
      {
        date: "2026-12-26",
        startTime: "23:00",
        wakeTime: "07:00",
        hours: calculateSleepDurationHours("23:00", "07:00"),
        quality: "great",
      },
      { profileId: "female", visibility: "shared" },
    );

    // 4. Optional Weight entries (decreasing 65.4 -> 64.8 kg)
    await sessionsRepo.healthLogs.create(
      {
        date: "2026-12-20",
        category: "weight",
        metricName: "Body Weight",
        value: 65.4,
        unit: "kg",
      },
      { profileId: "female", visibility: "private" },
    );
    await sessionsRepo.healthLogs.create(
      {
        date: "2026-12-26",
        category: "weight",
        metricName: "Body Weight",
        value: 64.8,
        unit: "kg",
      },
      { profileId: "female", visibility: "private" },
    );

    const stepLogs = await db.stepLogs.toArray();
    const waterLogs = await db.waterLogs.toArray();
    const sleepLogs = await db.sleepLogs.toArray();
    const healthLogs = await db.healthLogs.toArray();

    // Female viewer sees shared + female private, NOT male private
    const femaleSummary = computeWellnessSummary({
      stepLogs,
      waterLogs,
      sleepLogs,
      healthLogs,
      selectedDate: "2026-12-26",
      todayIso: "2026-12-26",
      viewerProfileId: "female",
      rangePreset: "7d",
      granularity: "daily",
    });

    assert.equal(femaleSummary.steps.todaySteps, 9600);
    assert.equal(femaleSummary.steps.todayPercent, 100);
    assert.equal(femaleSummary.steps.averageDailySteps, 7300); // (5000 + 9600) / 2
    assert.equal(femaleSummary.steps.highestDay?.steps, 9600);
    assert.equal(femaleSummary.steps.lowestDay?.steps, 5000);
    assert.equal(femaleSummary.steps.trend.direction, "increasing");

    assert.equal(femaleSummary.water.todayMl, 950); // 200 + 250 + 500
    assert.equal(femaleSummary.water.todayGoalMl, 2000);
    assert.equal(femaleSummary.water.remainingMl, 1050);
    assert.equal(femaleSummary.water.todayPercent, 48);

    assert.equal(femaleSummary.sleep.todayHours, 8);
    assert.equal(femaleSummary.sleep.weeklyAverageHours, 7.5);
    assert.equal(femaleSummary.sleep.monthlyAverageHours, 7.5);

    assert.equal(femaleSummary.weight.latestRecord?.value, 64.8);
    assert.equal(femaleSummary.weight.delta, -0.6);
    assert.equal(femaleSummary.weight.direction, "decreasing");
    assert.equal(femaleSummary.weight.trendPoints.length, 2);

    // Monthly & Weekly chart aggregation
    const monthlySummary = computeWellnessSummary({
      stepLogs,
      waterLogs,
      sleepLogs,
      healthLogs,
      selectedDate: "2026-12-26",
      todayIso: "2026-12-26",
      viewerProfileId: "female",
      rangePreset: "month",
      granularity: "monthly",
    });
    assert.equal(monthlySummary.charts.series.length, 1);
    assert.equal(monthlySummary.charts.series[0].steps, 14600);

    // Male viewer sees male private steps (7000) + shared (9600), and NOT female private weight
    const maleSummary = computeWellnessSummary({
      stepLogs,
      waterLogs,
      sleepLogs,
      healthLogs,
      selectedDate: "2026-12-26",
      todayIso: "2026-12-26",
      viewerProfileId: "male",
      profileFilter: "male",
    });
    assert.equal(maleSummary.steps.todaySteps, 7000);
    assert.equal(maleSummary.weight.latestRecord, null);

    // Analytics integration check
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
        focusSessions: [],
        stepLogs,
        waterLogs,
        sleepLogs,
        healthLogs,
      },
      {
        preset: "last_7_days",
        profileScope: "all",
        reportCategory: "wellness",
        granularity: "daily",
      },
      "2026-12-26",
      "female",
    );
    assert.equal(analytics.wellness.hasAnyRecords, true);
    assert.equal(analytics.wellness.totalStepsInRange, 14600);
    assert.equal(analytics.wellness.totalWaterMlInRange, 950);
    assert.equal(analytics.wellness.averageSleepHours, 7.5);
    assert.equal(analytics.wellness.weightSeries.length, 2);

    // Delete & Backup/Restore compatibility
    await sessionsRepo.stepLogs.delete(s1.id);
    const backup = await exportDatabaseBackup({ includePhotos: false }, db);
    assert.equal(backup.stores.stepLogs.length, 2);
    assert.equal(backup.stores.waterLogs.length, 3);
    assert.equal(backup.stores.sleepLogs.length, 2);
    assert.equal(backup.stores.healthLogs.length, 2);

    await applyBackupImport(backup, "replace_all", db);
    assert.equal(await db.stepLogs.count(), 2);
    assert.equal(await db.waterLogs.count(), 3);
    assert.equal(await db.sleepLogs.count(), 2);
    assert.equal(await db.healthLogs.count(), 2);
  } finally {
    db.close();
    await db.delete();
  }
});
