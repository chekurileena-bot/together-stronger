export type LocalProfileId = "male" | "female";

export type LocalSyncStatus = "local" | "synced";

export interface LocalProfile {
  id: LocalProfileId;
  displayName: string;
  gender: "male" | "female";
  accentColor: "blue" | "pink";
  updatedAt: string;
}

export interface NotificationPreferences {
  enabled: boolean;
  browserNotificationsEnabled: boolean;
  tasks: boolean;
  assignments: boolean;
  habits: boolean;
  bibleReading: boolean;
  prayers: boolean;
  studyGoal: boolean;
  calendarEvents: boolean;
  habitReminderTime: string;
  bibleReminderTime: string;
  prayerReminderTime: string;
}

export interface LocalWorkspaceSettings {
  workspaceName: string;
  workspaceDescription: string;
  activeProfileId: LocalProfileId;
  profiles: Record<LocalProfileId, LocalProfile>;
  lastBackupAt: string | null;
  storageWarningThresholdPercent: number;
  dailyFocusGoalMinutes?: number;
  notificationPreferences?: NotificationPreferences;
  updatedAt: string;
}

export interface SyncMetadata {
  id: string;
  createdBy: LocalProfileId;
  updatedBy: LocalProfileId;
  createdAt: string;
  updatedAt: string;
  syncStatus: LocalSyncStatus;
}

export interface HabitRecord extends SyncMetadata {
  title: string;
  category: string;
  frequency: "daily" | "weekly";
  targetPerWeek: number;
  archived: boolean;
}

export interface HabitCompletionRecord extends SyncMetadata {
  habitId: string;
  completedDate: string; // YYYY-MM-DD
  notes?: string;
}

export interface TaskRecord extends SyncMetadata {
  title: string;
  dueDate: string | null;
  priority: "low" | "medium" | "high";
  completed: boolean;
  completedAt: string | null;
  assignedTo: LocalProfileId | "both";
}

export interface AssignmentRecord extends SyncMetadata {
  course: string;
  title: string;
  dueDate: string;
  status: "todo" | "in_progress" | "submitted";
  notes?: string;
}

export interface MonthlyGoalRecord extends SyncMetadata {
  month: string; // YYYY-MM
  title: string;
  category: string;
  progressPercent: number;
  completed: boolean;
}

export interface BibleReadingRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  book: string;
  chapters: string;
  durationMinutes: number;
  reflection?: string;
}

export interface BibleNoteRecord extends SyncMetadata {
  passage: string;
  title: string;
  content: string;
  tags: string[];
}

export interface PrayerRequestRecord extends SyncMetadata {
  title: string;
  details: string;
  answered: boolean;
  answeredAt: string | null;
  answeredNote?: string;
}

export interface StudySessionRecord extends SyncMetadata {
  subject: string;
  durationMinutes: number;
  startedAt: string;
  notes?: string;
}

export interface StepLogRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  steps: number;
  goalSteps: number;
}

export interface WaterLogRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  milliliters: number;
  goalMilliliters: number;
}

export interface ScreenTimeLogRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  minutes: number;
  category?: string;
}

export interface EarningRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  source: string;
  amount: number;
  notes?: string;
}

export interface ExpenseRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  category: string;
  description: string;
  amount: number;
}

export interface MealRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  mealType: "breakfast" | "lunch" | "dinner" | "snack";
  title: string;
  notes?: string;
}

export interface MemoryRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  title: string;
  story: string;
}

export interface JournalEntryRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  title: string;
  content: string;
  mood?: string;
}

export interface GratitudeEntryRecord extends SyncMetadata {
  date: string; // YYYY-MM-DD
  items: string[];
}

export interface FavoriteQuoteRecord extends SyncMetadata {
  quote: string;
  author: string;
}

export interface AchievementRecord extends SyncMetadata {
  code: string;
  title: string;
  description: string;
  unlockedAt: string;
}

export type PhotoEntityType = "memory" | "meal" | "journal";

export interface PhotoRecord extends SyncMetadata {
  entityType: PhotoEntityType;
  entityId: string;
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  caption?: string;
  blob: Blob;
}

export interface SerializedPhotoRecord extends Omit<PhotoRecord, "blob"> {
  dataUrl: string;
}

export interface BackupTablesPayload {
  habits: HabitRecord[];
  habitCompletions: HabitCompletionRecord[];
  tasks: TaskRecord[];
  assignments: AssignmentRecord[];
  monthlyGoals: MonthlyGoalRecord[];
  bibleReadings: BibleReadingRecord[];
  bibleNotes: BibleNoteRecord[];
  prayerRequests: PrayerRequestRecord[];
  studySessions: StudySessionRecord[];
  stepLogs: StepLogRecord[];
  waterLogs: WaterLogRecord[];
  screenTimeLogs: ScreenTimeLogRecord[];
  earnings: EarningRecord[];
  expenses: ExpenseRecord[];
  meals: MealRecord[];
  memories: MemoryRecord[];
  journalEntries: JournalEntryRecord[];
  gratitudeEntries: GratitudeEntryRecord[];
  favoriteQuotes: FavoriteQuoteRecord[];
  achievements: AchievementRecord[];
}

export interface BackupPayloadV1 {
  schemaVersion: 1;
  appName: "Together Stronger";
  exportedAt: string;
  settings: LocalWorkspaceSettings;
  tables: BackupTablesPayload;
  photos: SerializedPhotoRecord[];
}

export interface StorageUsageInfo {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  percentUsed: number | null;
  photoCount: number;
  photoBytes: number;
  totalRecords: number;
  isWarning: boolean;
  warningReason: string | null;
}
