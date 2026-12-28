import type Dexie from "dexie";
import type { Transaction } from "dexie";
import {
  STORE_SCHEMAS_V1,
  STORE_SCHEMAS_V2,
  STORE_SCHEMAS_V3,
  STORE_SCHEMAS_V4,
  STORE_SCHEMAS_V5,
  STORE_SCHEMAS_V6,
  STORE_SCHEMAS_V7,
  STORE_SCHEMAS_V8,
  STORE_SCHEMAS_V9,
  type AssignmentStatus,
  type ProfileRecord,
} from "./schema.ts";

export const CURRENT_DB_VERSION = 9;

export function buildDefaultProfiles(now = new Date().toISOString()): ProfileRecord[] {
  return [
    {
      id: "female",
      displayName: "Female Partner",
      gender: "female",
      accentColor: "pink",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "male",
      displayName: "Male Partner",
      gender: "male",
      accentColor: "blue",
      createdAt: now,
      updatedAt: now,
    },
  ];
}

async function seedDefaultProfilesInTx(tx: Transaction): Promise<void> {
  const table = tx.table<ProfileRecord, string>("profiles");
  const defaults = buildDefaultProfiles();
  for (const profile of defaults) {
    const existing = await table.get(profile.id);
    if (!existing) {
      await table.put(profile);
    }
  }
}

async function upgradeStage3RecordsInTx(tx: Transaction): Promise<void> {
  await tx
    .table("tasks")
    .toCollection()
    .modify((task: Record<string, unknown>) => {
      if (!Array.isArray(task.tags)) task.tags = [];
      if (typeof task.recurrence !== "string") task.recurrence = "none";
      if (task.dueTime === undefined) task.dueTime = null;
      if (task.reminderAt === undefined) task.reminderAt = null;
    });

  await tx
    .table("assignments")
    .toCollection()
    .modify((assignment: Record<string, unknown>) => {
      if (assignment.status === "todo") {
        assignment.status = "not_started" satisfies AssignmentStatus;
      }
      if (!assignment.assignedTo) assignment.assignedTo = "both";
      if (!assignment.priority) assignment.priority = "medium";
      if (!assignment.startDate) {
        assignment.startDate =
          typeof assignment.createdAt === "string"
            ? assignment.createdAt.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
      }
      if (!Array.isArray(assignment.attachments)) {
        assignment.attachments = [];
      }
    });

  await tx
    .table("goals")
    .toCollection()
    .modify((goal: Record<string, unknown>) => {
      if (!goal.assignedTo) goal.assignedTo = "both";
      if (!goal.trackingMode) goal.trackingMode = "numeric";
      if (!goal.unit) goal.unit = "units";
      if (!Array.isArray(goal.milestones)) goal.milestones = [];
      const month =
        typeof goal.month === "string"
          ? goal.month
          : new Date().toISOString().slice(0, 7);
      if (!goal.startDate) goal.startDate = `${month}-01`;
      if (!goal.targetDate) {
        const [y, m] = month.split("-").map(Number);
        const lastDay = new Date(y || 2026, m || 1, 0).getDate();
        goal.targetDate = `${month}-${String(lastDay).padStart(2, "0")}`;
      }
    });
}

async function upgradeStage4HabitsInTx(tx: Transaction): Promise<void> {
  await tx
    .table("habits")
    .toCollection()
    .modify((habit: Record<string, unknown>) => {
      if (!habit.icon) habit.icon = "flame";
      if (!habit.color) habit.color = "peach";
      if (!habit.assignedTo) habit.assignedTo = "both";
      if (!Array.isArray(habit.weekdays)) {
        habit.weekdays = [0, 1, 2, 3, 4, 5, 6];
      }
      if (typeof habit.dailyTarget !== "number") habit.dailyTarget = 1;
      if (!habit.startDate) {
        habit.startDate =
          typeof habit.createdAt === "string"
            ? habit.createdAt.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
      }
      if (habit.targetDate === undefined) habit.targetDate = null;
      if (habit.preferredTime === undefined) habit.preferredTime = null;
      if (habit.reminderTime === undefined) habit.reminderTime = null;
    });
}

async function upgradeStage5BibleInTx(tx: Transaction): Promise<void> {
  await tx
    .table("bibleReadings")
    .toCollection()
    .modify((reading: Record<string, unknown>) => {
      if (typeof reading.completed !== "boolean") {
        reading.completed = true;
      }
      if (reading.completedAt === undefined) {
        reading.completedAt =
          reading.completed && typeof reading.updatedAt === "string"
            ? reading.updatedAt
            : null;
      }
      if (!reading.assignedTo) reading.assignedTo = "both";
      if (reading.planId === undefined) reading.planId = null;
      if (reading.dayNumber === undefined) reading.dayNumber = null;
    });

  await tx
    .table("savedVerses")
    .toCollection()
    .modify((verse: Record<string, unknown>) => {
      if (!verse.book && typeof verse.reference === "string") {
        const match = /^((?:[1-3]\s+)?[A-Za-z\s]+?)\s+\d+/.exec(
          verse.reference.trim(),
        );
        verse.book = match ? match[1].trim() : verse.reference.trim();
      }
      if (!verse.date) {
        verse.date =
          typeof verse.createdAt === "string"
            ? verse.createdAt.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
      }
      if (typeof verse.isFavorite !== "boolean") verse.isFavorite = true;
      if (typeof verse.isPromise !== "boolean") verse.isPromise = false;
      if (!verse.assignedTo) verse.assignedTo = "both";
    });

  await tx
    .table("bibleNotes")
    .toCollection()
    .modify((note: Record<string, unknown>) => {
      if (!note.book && typeof note.passage === "string") {
        const match = /^((?:[1-3]\s+)?[A-Za-z\s]+?)\s+\d+/.exec(
          note.passage.trim(),
        );
        note.book = match ? match[1].trim() : note.passage.trim();
      }
      if (note.chapter === undefined) note.chapter = null;
      if (note.startVerse === undefined) note.startVerse = null;
      if (note.endVerse === undefined) note.endVerse = null;
      if (note.linkedVerseId === undefined) note.linkedVerseId = null;
      if (!note.assignedTo) note.assignedTo = "both";
    });
}

async function upgradeStage6PrayersInTx(tx: Transaction): Promise<void> {
  await tx
    .table("prayerRequests")
    .toCollection()
    .modify((prayer: Record<string, unknown>) => {
      const answered = Boolean(prayer.answered);
      if (!prayer.status) {
        prayer.status = answered ? "answered" : "active";
      }
      if (!prayer.priority) {
        prayer.priority = "medium";
      }
      if (!prayer.assignedTo) {
        prayer.assignedTo = "both";
      }
      if (!prayer.createdDate) {
        prayer.createdDate =
          typeof prayer.createdAt === "string"
            ? prayer.createdAt.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
      }
      if (prayer.targetDate === undefined) {
        prayer.targetDate = null;
      }
    });
}

async function upgradeStage10FocusInTx(tx: Transaction): Promise<void> {
  await tx
    .table("focusSessions")
    .toCollection()
    .modify((session: Record<string, unknown>) => {
      if (!session.status) {
        session.status = "completed";
      }
      if (!session.activityType) {
        if (session.sessionType === "bible_reading") {
          session.activityType = "Bible Study";
        } else if (session.category === "Reading") {
          session.activityType = "Reading";
        } else {
          session.activityType = "Study";
        }
      }
      if (!session.title) {
        session.title =
          typeof session.subject === "string" && session.subject.trim()
            ? session.subject.trim()
            : "Study Session";
      }
      if (typeof session.durationSeconds !== "number") {
        const mins =
          typeof session.durationMinutes === "number"
            ? session.durationMinutes
            : 0;
        session.durationSeconds = Math.max(0, Math.round(mins * 60));
      }
      if (typeof session.accumulatedSeconds !== "number") {
        session.accumulatedSeconds = session.durationSeconds;
      }
      if (session.endedAt === undefined) {
        session.endedAt =
          typeof session.updatedAt === "string"
            ? session.updatedAt
            : typeof session.startedAt === "string"
              ? session.startedAt
              : null;
      }
      if (!session.assignedTo) {
        session.assignedTo =
          session.createdBy === "female" || session.createdBy === "male"
            ? session.createdBy
            : "both";
      }
      if (!Array.isArray(session.tags)) {
        session.tags = [];
      }
    });
}

async function upgradeStage11InTx(tx: Transaction): Promise<void> {
  await tx
    .table("calendarEvents")
    .toCollection()
    .modify((evt: Record<string, unknown>) => {
      if (!evt.assignedTo) {
        evt.assignedTo =
          evt.createdBy === "female" || evt.createdBy === "male"
            ? evt.createdBy
            : "both";
      }
    });

  await tx
    .table("achievements")
    .toCollection()
    .modify((ach: Record<string, unknown>) => {
      if (!ach.profileId) {
        ach.profileId =
          ach.createdBy === "male" ? "male" : "female";
      }
    });
}

/**
 * Registers versioned Dexie schema definitions and upgrade hooks.
 */
export function applyDatabaseMigrations(db: Dexie): void {
  db.version(1).stores(STORE_SCHEMAS_V1);

  db.version(2)
    .stores(STORE_SCHEMAS_V2)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
    });

  db.version(3)
    .stores(STORE_SCHEMAS_V3)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
    });

  db.version(4)
    .stores(STORE_SCHEMAS_V4)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
    });

  db.version(5)
    .stores(STORE_SCHEMAS_V5)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
      await upgradeStage5BibleInTx(tx);
    });

  db.version(6)
    .stores(STORE_SCHEMAS_V6)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
      await upgradeStage5BibleInTx(tx);
    });

  db.version(7)
    .stores(STORE_SCHEMAS_V7)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
      await upgradeStage5BibleInTx(tx);
      await upgradeStage6PrayersInTx(tx);
    });

  db.version(8)
    .stores(STORE_SCHEMAS_V8)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
      await upgradeStage5BibleInTx(tx);
      await upgradeStage6PrayersInTx(tx);
      await upgradeStage10FocusInTx(tx);
    });

  db.version(9)
    .stores(STORE_SCHEMAS_V9)
    .upgrade(async (tx) => {
      await seedDefaultProfilesInTx(tx);
      await upgradeStage3RecordsInTx(tx);
      await upgradeStage4HabitsInTx(tx);
      await upgradeStage5BibleInTx(tx);
      await upgradeStage6PrayersInTx(tx);
      await upgradeStage10FocusInTx(tx);
      await upgradeStage11InTx(tx);
    });

  db.on("populate", (tx) => {
    void seedDefaultProfilesInTx(tx);
  });
}
