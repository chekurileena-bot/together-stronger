import "fake-indexeddb/auto";
import assert from "node:assert/strict";
import test from "node:test";
import {
  filterAssignments,
  getAssignmentEffectiveStatus,
  getDeadlineCountdown,
  groupAssignmentsByDueDate,
} from "../src/features/assignments/logic.ts";
import {
  computeGoalProgressPercent,
  computeMonthlyGoalReview,
} from "../src/features/goals/logic.ts";
import {
  computeNextRecurrenceDate,
  computeTasksSummary,
  filterAndSortTasks,
} from "../src/features/tasks/logic.ts";
import { exportDatabaseBackup } from "../src/lib/database/backup/export.ts";
import {
  applyBackupImport,
  inspectBackupImport,
} from "../src/lib/database/backup/import.ts";
import { createDatabaseInstance } from "../src/lib/database/db.ts";
import { createGoalsRepository } from "../src/lib/database/repositories/goals.repository.ts";
import { createTasksRepository } from "../src/lib/database/repositories/tasks.repository.ts";
import { resetLocalSettings } from "../src/lib/storage/local-storage.ts";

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
      store.set(key, String(value));
    },
  };
  Object.defineProperty(globalThis, "localStorage", {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
}

installMemoryLocalStorage();

test("tasks: create, edit, delete, complete, reopen, profile assignment, visibility, and recurrence", async () => {
  resetLocalSettings();
  const dbName = `ts-stage3-tasks-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const repo = createTasksRepository(() => db);

    // 1. Create with reminder + tags + urgent priority + daily recurrence
    const dailyTask = await repo.createTaskWithReminder(
      {
        title: "Read 4 Bible chapters",
        description: "Morning scripture reading",
        category: "Spiritual",
        tags: ["bible", "morning"],
        date: "2026-12-24",
        dueDate: "2026-12-24",
        dueTime: "07:00",
        priority: "urgent",
        completed: false,
        completedAt: null,
        assignedTo: "both",
        recurrence: "daily",
        reminderAt: "2026-12-24T06:45",
        parentRecurringTaskId: null,
      },
      { profileId: "female", visibility: "shared" },
    );

    assert.equal(await db.notifications.count(), 1);

    // 2. Private task created by female is invisible to male profile
    await repo.tasks.create(
      {
        title: "Secret gift shopping",
        category: "Personal",
        tags: [],
        date: "2026-12-24",
        dueDate: "2026-12-24",
        priority: "low",
        completed: false,
        completedAt: null,
        assignedTo: "female",
        recurrence: "none",
      },
      { profileId: "female", visibility: "private" },
    );

    const visibleToMale = await repo.tasks.list("male");
    const visibleToFemale = await repo.tasks.list("female");
    assert.equal(visibleToMale.length, 1);
    assert.equal(visibleToFemale.length, 2);

    // 3. Edit task
    const edited = await repo.tasks.update(
      dailyTask.id,
      { title: "Read 4 Bible chapters together" },
      "male",
    );
    assert.equal(edited.title, "Read 4 Bible chapters together");

    // 4. Complete recurring task -> generates next occurrence for 2026-12-25
    const completedRes = await repo.toggleTaskComplete(dailyTask.id, "male");
    assert.equal(completedRes.task.completed, true);
    assert.equal(completedRes.nextOccurrence?.dueDate, "2026-12-25");
    assert.equal(completedRes.nextOccurrence?.completed, false);

    // 5. Reopen completed task
    const reopened = await repo.toggleTaskComplete(dailyTask.id, "male");
    assert.equal(reopened.task.completed, false);
    assert.equal(reopened.task.completedAt, null);

    // 6. Recurrence date calculations (weekly, monthly month-end clamp, custom)
    assert.equal(computeNextRecurrenceDate("2026-12-24", "weekly"), "2026-12-31");
    assert.equal(computeNextRecurrenceDate("2026-01-31", "monthly"), "2026-02-28");
    assert.equal(computeNextRecurrenceDate("2026-12-24", "custom", 5), "2026-12-29");

    // 7. Filtering, sorting, and summary
    const filtered = filterAndSortTasks(await repo.tasks.list("female"), {
      view: "all",
      statusFilter: "pending",
      priorityFilter: "urgent",
      profileFilter: "both",
      dateFilter: "",
      searchQuery: "bible",
      sortBy: "priority_desc",
      todayIso: "2026-12-24",
    });
    assert.equal(filtered.length, 2); // original reopened + 12-25 occurrence

    const summary = computeTasksSummary(
      await repo.tasks.list("female"),
      "2026-12-24",
    );
    assert.equal(summary.todayTotal, 2);

    // 8. Delete task
    await repo.tasks.delete(dailyTask.id);
    assert.equal(await db.tasks.get(dailyTask.id), undefined);
  } finally {
    db.close();
    await db.delete();
  }
});

test("assignments: deadline countdowns, overdue detection, status separation, and calendar grouping", async () => {
  const dbName = `ts-stage3-assignments-${Date.now()}`;
  const db = createDatabaseInstance(dbName);

  try {
    const repo = createTasksRepository(() => db);

    const overdueItem = await repo.assignments.create({
      course: "Algorithms",
      title: "Graph Homework",
      category: "Algorithms",
      assignedTo: "male",
      startDate: "2026-12-10",
      dueDate: "2026-12-20",
      priority: "high",
      status: "in_progress",
      submittedAt: null,
      attachments: [],
    });

    const dueSoonItem = await repo.assignments.create({
      course: "Database Systems",
      title: "Schema Design",
      category: "Database Systems",
      assignedTo: "female",
      startDate: "2026-12-18",
      dueDate: "2026-12-26",
      priority: "urgent",
      status: "not_started",
      submittedAt: null,
      attachments: [],
    });

    assert.equal(
      getAssignmentEffectiveStatus(overdueItem, "2026-12-24"),
      "overdue",
    );
    assert.equal(
      getDeadlineCountdown(overdueItem.dueDate, overdueItem.status, "2026-12-24")
        .label,
      "4 days overdue",
    );
    assert.equal(
      getDeadlineCountdown(dueSoonItem.dueDate, dueSoonItem.status, "2026-12-24")
        .label,
      "2 days left",
    );

    // Marking completed MUST NOT automatically mark submitted
    const completed = await repo.updateAssignmentStatus(
      dueSoonItem.id,
      "completed",
      { profileId: "female" },
    );
    assert.equal(completed.status, "completed");
    assert.equal(completed.submittedAt, null);

    // Explicitly marking submitted sets submittedAt
    const submitted = await repo.updateAssignmentStatus(
      dueSoonItem.id,
      "submitted",
      { submissionDate: "2026-12-24", profileId: "female" },
    );
    assert.equal(submitted.status, "submitted");
    assert.equal(submitted.submittedAt, "2026-12-24");

    const all = await repo.assignments.list();
    assert.equal(
      filterAssignments(all, {
        tab: "overdue",
        subjectFilter: "all",
        profileFilter: "all",
        searchQuery: "",
        todayIso: "2026-12-24",
      }).length,
      1,
    );

    const grouped = groupAssignmentsByDueDate(all, "2026-12");
    assert.equal(grouped["2026-12-20"].length, 1);
    assert.equal(grouped["2026-12-26"].length, 1);
  } finally {
    db.close();
    await db.delete();
  }
});

test("monthly goals: numeric & percentage progress, milestones, achievements, review, refresh, and backup/restore", async () => {
  resetLocalSettings();
  const dbName = `ts-stage3-goals-${Date.now()}`;
  const db1 = createDatabaseInstance(dbName);

  try {
    const goalsRepo = createGoalsRepository(() => db1);
    const tasksRepo = createTasksRepository(() => db1);

    const savingsGoal = await goalsRepo.goals.create({
      title: "Save ₹3,000 this month",
      description: "Shared emergency savings",
      category: "Financial",
      assignedTo: "both",
      month: "2026-12",
      startDate: "2026-12-01",
      targetDate: "2026-12-31",
      trackingMode: "numeric",
      unit: "₹",
      targetValue: 3000,
      currentValue: 0,
      progressPercent: 0,
      completed: false,
      milestones: [
        {
          id: "m1",
          title: "Halfway",
          targetValue: 1500,
          reached: false,
          reachedAt: null,
        },
      ],
    });

    assert.equal(computeGoalProgressPercent(75, 100, "percentage"), 75);

    const step1 = await goalsRepo.recordGoalProgress(
      savingsGoal.id,
      1500,
      "2026-12-15",
      "Mid-month deposit",
      "female",
    );
    assert.equal(step1.goal.progressPercent, 50);
    assert.equal(step1.goal.milestones[0].reached, true);
    assert.equal(step1.goal.completed, false);

    const step2 = await goalsRepo.recordGoalProgress(
      savingsGoal.id,
      1500,
      "2026-12-24",
      "Goal met!",
      "male",
    );
    assert.equal(step2.goal.progressPercent, 100);
    assert.equal(step2.goal.completed, true);
    assert.equal(await db1.achievements.count(), 1);

    // Incomplete goal for review comparison
    await goalsRepo.goals.create({
      title: "Read 5 books",
      category: "Personal",
      assignedTo: "female",
      month: "2026-12",
      startDate: "2026-12-01",
      targetDate: "2026-12-31",
      trackingMode: "numeric",
      unit: "books",
      targetValue: 5,
      currentValue: 2,
      progressPercent: 40,
      completed: false,
      milestones: [],
    });

    const review = computeMonthlyGoalReview(
      await goalsRepo.goals.list(),
      await tasksRepo.achievements.list(),
      "2026-12",
    );
    assert.equal(review.completedGoals.length, 1);
    assert.equal(review.incompleteGoals.length, 1);
    assert.equal(review.averageProgressPercent, 70);
    assert.equal(review.achievements.length, 1);

    // Backup & restore compatibility
    const backup = await exportDatabaseBackup({ includePhotos: false }, db1);
    db1.close();

    // Reopen fresh instance to verify refresh persistence + restore
    const db2 = createDatabaseInstance(dbName);
    try {
      const reloadedGoal = await db2.goals.get(savingsGoal.id);
      assert.equal(reloadedGoal?.progressPercent, 100);

      const inspected = await inspectBackupImport(JSON.stringify(backup), db2);
      assert.equal(inspected.valid, true);
      if (!inspected.valid) throw new Error("Expected valid backup");

      const restored = await applyBackupImport(
        inspected.payload,
        "replace_all",
        db2,
      );
      assert.ok(restored.importedRecords >= 4);
      assert.equal((await db2.goals.get(savingsGoal.id))?.completed, true);
    } finally {
      db2.close();
    }
  } finally {
    await db1.delete();
  }
});
