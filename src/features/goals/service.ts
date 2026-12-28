import { createEntityRepository } from "@/lib/storage/database";
import type {
  AchievementRecord,
  EarningRecord,
  ExpenseRecord,
  MonthlyGoalRecord,
  ScreenTimeLogRecord,
  StepLogRecord,
  WaterLogRecord,
} from "@/lib/storage/storage-types";

export const monthlyGoalsRepository = createEntityRepository<MonthlyGoalRecord>(
  (db) => db.monthlyGoals,
);

export const achievementsRepository = createEntityRepository<AchievementRecord>(
  (db) => db.achievements,
);

export const stepLogsRepository = createEntityRepository<StepLogRecord>(
  (db) => db.stepLogs,
);

export const waterLogsRepository = createEntityRepository<WaterLogRecord>(
  (db) => db.waterLogs,
);

export const screenTimeLogsRepository =
  createEntityRepository<ScreenTimeLogRecord>((db) => db.screenTimeLogs);

export const earningsRepository = createEntityRepository<EarningRecord>(
  (db) => db.earnings,
);

export const expensesRepository = createEntityRepository<ExpenseRecord>(
  (db) => db.expenses,
);
