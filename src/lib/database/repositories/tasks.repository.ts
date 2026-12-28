import { computeNextRecurrenceDate } from "../../../features/tasks/logic.ts";
import { getDatabase, type TogetherStrongerDb } from "../db.ts";
import type {
  AchievementRecord,
  AssignmentRecord,
  AssignmentStatus,
  CalendarEventRecord,
  NotificationRecord,
  ProfileId,
  RecordVisibility,
  TaskRecord,
} from "../schema.ts";
import {
  createDomainRepository,
  generateRecordId,
  readStoredActiveProfileId,
  type NewDomainInput,
} from "./base.repository.ts";

export function createTasksRepository(
  dbProvider: () => TogetherStrongerDb = getDatabase,
) {
  const tasks = createDomainRepository<TaskRecord>(
    {
      selectTable: (db) => db.tasks,
      searchFields: ["title", "description", "category", "tags"],
      dateField: "date",
    },
    dbProvider,
  );

  const assignments = createDomainRepository<AssignmentRecord>(
    {
      selectTable: (db) => db.assignments,
      searchFields: ["course", "title", "description", "category", "notes"],
      dateField: "dueDate",
    },
    dbProvider,
  );

  const calendarEvents = createDomainRepository<CalendarEventRecord>(
    {
      selectTable: (db) => db.calendarEvents,
      searchFields: ["title", "category", "notes"],
      dateField: "date",
    },
    dbProvider,
  );

  const notifications = createDomainRepository<NotificationRecord>(
    {
      selectTable: (db) => db.notifications,
      searchFields: ["title", "message", "category"],
      dateField: "date",
    },
    dbProvider,
  );

  const achievements = createDomainRepository<AchievementRecord>(
    {
      selectTable: (db) => db.achievements,
      searchFields: ["code", "title", "description", "category"],
      dateField: "unlockedAt",
    },
    dbProvider,
  );

  return {
    tasks,
    assignments,
    calendarEvents,
    notifications,
    achievements,

    async createTaskWithReminder(
      input: NewDomainInput<TaskRecord>,
      options: { profileId?: ProfileId; visibility?: RecordVisibility } = {},
    ): Promise<TaskRecord> {
      const db = dbProvider();
      const profileId = options.profileId ?? readStoredActiveProfileId();
      const visibility = options.visibility ?? "shared";
      const now = new Date().toISOString();

      return db.transaction("rw", db.tasks, db.notifications, async () => {
        const task: TaskRecord = {
          ...input,
          tags: input.tags ?? [],
          recurrence: input.recurrence ?? "none",
          id: generateRecordId(),
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility,
          syncStatus: "local",
        };
        await db.tasks.add(task);

        if (task.reminderAt) {
          const notif: NotificationRecord = {
            id: generateRecordId(),
            date: (task.dueDate ?? task.date).slice(0, 10),
            category: "Task Reminder",
            title: `Reminder: ${task.title}`,
            message: `Scheduled for ${task.reminderAt.replace("T", " ")}`,
            targetProfileId: task.assignedTo,
            read: false,
            createdAt: now,
            updatedAt: now,
            createdBy: profileId,
            updatedBy: profileId,
            visibility,
            syncStatus: "local",
          };
          await db.notifications.add(notif);
        }

        return task;
      });
    },

    /**
     * Toggles task completion inside a Dexie transaction.
     * When completing a recurring task, automatically generates the next occurrence
     * unless that occurrence has already been generated.
     */
    async toggleTaskComplete(
      taskId: string,
      profileId: ProfileId = readStoredActiveProfileId(),
    ): Promise<{ task: TaskRecord; nextOccurrence?: TaskRecord }> {
      const db = dbProvider();
      return db.transaction("rw", db.tasks, db.notifications, async () => {
        const existing = await db.tasks.get(taskId);
        if (!existing) {
          throw new Error("Task not found.");
        }

        const now = new Date().toISOString();
        const nextCompleted = !existing.completed;
        const updatedTask: TaskRecord = {
          ...existing,
          completed: nextCompleted,
          completedAt: nextCompleted ? now : null,
          updatedAt: now,
          updatedBy: profileId,
          syncStatus: "local",
        };
        await db.tasks.put(updatedTask);

        let nextOccurrence: TaskRecord | undefined;

        if (nextCompleted && existing.recurrence !== "none") {
          const baseDate = (existing.dueDate ?? existing.date).slice(0, 10);
          const nextDueDate = computeNextRecurrenceDate(
            baseDate,
            existing.recurrence,
            existing.recurrenceIntervalDays,
          );

          if (nextDueDate) {
            const rootId = existing.parentRecurringTaskId ?? existing.id;
            const duplicate = await db.tasks
              .filter(
                (t) =>
                  (t.parentRecurringTaskId === rootId || t.id === rootId) &&
                  (t.dueDate ?? t.date).slice(0, 10) === nextDueDate &&
                  !t.completed,
              )
              .first();

            if (!duplicate) {
              nextOccurrence = {
                ...existing,
                id: generateRecordId(),
                date: nextDueDate,
                dueDate: nextDueDate,
                completed: false,
                completedAt: null,
                parentRecurringTaskId: rootId,
                createdAt: now,
                updatedAt: now,
                createdBy: existing.createdBy,
                updatedBy: profileId,
                syncStatus: "local",
              };
              await db.tasks.add(nextOccurrence);
            }
          }
        }

        return { task: updatedTask, nextOccurrence };
      });
    },

    /**
     * Updates assignment status explicitly. Marking an assignment "completed"
     * never automatically marks it as "submitted".
     */
    async updateAssignmentStatus(
      assignmentId: string,
      status: AssignmentStatus,
      options: { submissionDate?: string | null; profileId?: ProfileId } = {},
    ): Promise<AssignmentRecord> {
      const existing = await assignments.getById(assignmentId);
      if (!existing) {
        throw new Error("Assignment not found.");
      }

      const profileId = options.profileId ?? readStoredActiveProfileId();
      const submittedAt =
        status === "submitted"
          ? (options.submissionDate ?? new Date().toISOString().slice(0, 10))
          : null;

      return assignments.update(
        assignmentId,
        {
          status,
          submittedAt,
        },
        profileId,
      );
    },
  };
}

export const tasksRepository = createTasksRepository();
