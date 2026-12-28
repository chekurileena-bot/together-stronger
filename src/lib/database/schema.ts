export type ProfileId = "male" | "female";
export type RecordVisibility = "shared" | "private";
export type SyncStatus = "local" | "synced";

export interface BaseRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  createdBy: ProfileId;
  updatedBy: ProfileId;
  visibility: RecordVisibility;
  syncStatus: SyncStatus;
}

export interface ProfileRecord {
  id: ProfileId;
  displayName: string;
  gender: ProfileId;
  accentColor: "blue" | "pink";
  bio?: string;
  avatarUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export type HabitFrequency = "daily" | "weekdays" | "weekly" | "custom";

export type HabitIconKey =
  | "flame"
  | "book-open"
  | "heart"
  | "footprints"
  | "droplets"
  | "sparkles"
  | "sun"
  | "dumbbell"
  | "brain"
  | "moon";

export type HabitColorKey =
  | "pink"
  | "lavender"
  | "blue"
  | "mint"
  | "cream"
  | "peach";

export interface HabitRecord extends BaseRecord {
  title: string;
  description?: string;
  category: string;
  icon: HabitIconKey;
  color: HabitColorKey;
  assignedTo: ProfileId | "both";
  frequency: HabitFrequency;
  weekdays: number[]; // 0 (Sun) - 6 (Sat), used when frequency === "weekdays"
  customIntervalDays?: number; // used when frequency === "custom"
  dailyTarget: number;
  targetPerWeek: number;
  startDate: string; // YYYY-MM-DD
  targetDate?: string | null;
  preferredTime?: string | null; // HH:mm
  reminderTime?: string | null; // HH:mm
  archived: boolean;
}

export interface HabitLogRecord extends BaseRecord {
  habitId: string;
  date: string; // YYYY-MM-DD
  completed: boolean;
  notes?: string;
}

export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskRecurrence = "none" | "daily" | "weekly" | "monthly" | "custom";

export interface TaskRecord extends BaseRecord {
  title: string;
  description?: string;
  category: string;
  tags: string[];
  date: string; // YYYY-MM-DD
  dueDate: string | null;
  dueTime?: string | null; // HH:mm
  priority: TaskPriority;
  completed: boolean;
  completedAt: string | null;
  assignedTo: ProfileId | "both";
  recurrence: TaskRecurrence;
  recurrenceIntervalDays?: number;
  reminderAt?: string | null;
  parentRecurringTaskId?: string | null;
}

export type AssignmentStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "submitted";

export interface AssignmentAttachment {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  dataUrl: string;
}

export interface AssignmentRecord extends BaseRecord {
  course: string; // Subject name
  title: string;
  description?: string;
  category: string;
  assignedTo: ProfileId | "both";
  startDate: string; // YYYY-MM-DD
  dueDate: string; // Submission deadline YYYY-MM-DD
  priority: TaskPriority;
  status: AssignmentStatus;
  submittedAt?: string | null;
  attachments?: AssignmentAttachment[];
  notes?: string;
}

export type GoalCategory =
  | "Spiritual"
  | "Academic"
  | "Physical"
  | "Financial"
  | "Personal"
  | "Relationship"
  | "Other";

export interface GoalMilestone {
  id: string;
  title: string;
  targetValue: number;
  reached: boolean;
  reachedAt?: string | null;
}

export interface GoalRecord extends BaseRecord {
  title: string;
  description?: string;
  category: GoalCategory | string;
  assignedTo: ProfileId | "both";
  month: string; // YYYY-MM
  startDate: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  trackingMode: "numeric" | "percentage";
  unit: string;
  targetValue: number;
  currentValue: number;
  progressPercent: number;
  completed: boolean;
  completedAt?: string | null;
  milestones: GoalMilestone[];
  reflection?: string;
}

export interface GoalProgressRecord extends BaseRecord {
  goalId: string;
  date: string;
  deltaValue: number;
  previousValue?: number;
  newValue?: number;
  note?: string;
}

export type BibleReadingPlanTemplateKey =
  | "one_year"
  | "nt_90_days"
  | "psalms_proverbs"
  | "custom";

export type BibleReadingPlanStatus = "active" | "paused" | "completed";

export interface BibleReadingPlanRecord extends BaseRecord {
  templateKey: BibleReadingPlanTemplateKey;
  title: string;
  description: string;
  status: BibleReadingPlanStatus;
  startDate: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  assignedTo: ProfileId | "both";
  booksIncluded: string[];
  chaptersPerDay: number;
  totalReadings: number;
}

export interface BibleReadingRecord extends BaseRecord {
  date: string;
  book: string;
  chapters: string;
  verseRange?: string;
  durationMinutes: number;
  reflection?: string;
  planId?: string | null;
  dayNumber?: number | null;
  completed?: boolean;
  completedAt?: string | null;
  assignedTo?: ProfileId | "both";
}

export interface BibleNoteRecord extends BaseRecord {
  date: string;
  passage: string;
  title: string;
  category: string;
  content: string;
  tags: string[];
  book?: string;
  chapter?: number | null;
  startVerse?: number | null;
  endVerse?: number | null;
  linkedVerseId?: string | null;
  assignedTo?: ProfileId | "both";
}

export type BibleTranslationLicenseStatus =
  | "unlicensed"
  | "public_domain"
  | "authorized_provider"
  | "licensed_offline";

export type BibleContentProviderType =
  | "none"
  | "public_domain_archive"
  | "authorized_api"
  | "licensed_file";

export interface BibleVerseContentItem {
  verse: number;
  text: string;
}

export interface BibleTranslationRecord extends BaseRecord {
  code: string;
  name: string;
  language: string;
  copyrightHolder: string;
  licenseStatus: BibleTranslationLicenseStatus;
  licenseReference?: string;
  licenseNotes?: string;
  offlinePermitted: boolean;
  providerType: BibleContentProviderType;
  importedChaptersCount: number;
  isAvailable: boolean;
}

export interface BibleChapterRecord extends BaseRecord {
  translationCode: string;
  book: string;
  bookOrder: number;
  testament: "old" | "new";
  chapter: number;
  verses: BibleVerseContentItem[];
  sourceLabel: string;
  licenseReference?: string;
}

export type VerseHighlightColor =
  | "none"
  | "pink"
  | "lavender"
  | "blue"
  | "mint"
  | "cream"
  | "peach";

export interface BibleVerseAnnotationRecord extends BaseRecord {
  translationCode: string;
  book: string;
  chapter: number;
  verse: number;
  reference: string;
  highlightColor: VerseHighlightColor;
  bookmarked: boolean;
  assignedTo?: ProfileId | "both";
}

export interface SavedVerseRecord extends BaseRecord {
  reference: string;
  text: string;
  translation: string;
  category: string;
  book?: string;
  date?: string; // YYYY-MM-DD
  isPromise?: boolean;
  isFavorite?: boolean;
  notes?: string;
  assignedTo?: ProfileId | "both";
}

export type PrayerPriority = "low" | "medium" | "high";
export type PrayerStatus = "active" | "answered" | "archived";
export type PrayerJournalType =
  | "prayer_reflection"
  | "gratitude"
  | "spiritual_reflection";

export interface PrayerRequestRecord extends BaseRecord {
  title: string;
  category: string;
  details: string;
  answered: boolean;
  answeredAt: string | null;
  priority?: PrayerPriority;
  status?: PrayerStatus;
  assignedTo?: ProfileId | "both";
  createdDate?: string; // YYYY-MM-DD
  targetDate?: string | null; // YYYY-MM-DD
  testimony?: string;
}

export interface PrayerUpdateRecord extends BaseRecord {
  prayerRequestId: string;
  date: string;
  note: string;
  marksAnswered: boolean;
}

export interface PrayerLogRecord extends BaseRecord {
  date: string; // YYYY-MM-DD
  scopeKey: string; // "daily" or prayerRequestId
  prayerRequestId?: string | null;
  completed: boolean;
  completedAt: string | null;
  durationMinutes?: number;
  notes?: string;
  assignedTo?: ProfileId | "both";
}

export interface PrayerJournalEntryRecord extends BaseRecord {
  date: string; // YYYY-MM-DD
  entryType: PrayerJournalType;
  title: string;
  content: string;
  category: string;
  tags: string[];
  linkedPrayerId?: string | null;
  assignedTo: ProfileId | "both";
}

export type FocusActivityType =
  | "Study"
  | "Reading"
  | "Bible Study"
  | "Assignment"
  | "Research"
  | "Other";

export type FocusSessionStatus = "running" | "paused" | "completed";

export interface FocusSessionRecord extends BaseRecord {
  title?: string;
  activityType?: FocusActivityType;
  sessionType: "study" | "bible_reading" | "deep_work";
  category: string;
  subject: string;
  date: string; // YYYY-MM-DD
  startedAt: string; // ISO timestamp
  endedAt?: string | null; // ISO timestamp
  lastResumedAt?: string | null; // ISO timestamp when current active segment began
  accumulatedSeconds?: number; // exact elapsed seconds prior to current segment
  durationSeconds?: number; // exact finalized seconds on stop
  durationMinutes: number; // finalized minutes
  status?: FocusSessionStatus;
  assignedTo?: ProfileId | "both";
  tags?: string[];
  notes?: string;
}

export interface HealthLogRecord extends BaseRecord {
  date: string;
  category: string;
  metricName: string;
  value: number;
  unit: string;
  notes?: string;
}

export interface StepLogRecord extends BaseRecord {
  date: string;
  steps: number;
  goalSteps: number;
  notes?: string;
}

export interface WaterLogRecord extends BaseRecord {
  date: string;
  milliliters: number;
  goalMilliliters: number;
  notes?: string;
}

export interface SleepLogRecord extends BaseRecord {
  date: string;
  hours: number;
  quality: "poor" | "fair" | "good" | "great";
  startTime?: string; // HH:mm
  wakeTime?: string; // HH:mm
  notes?: string;
}

export interface EarningRecord extends BaseRecord {
  date: string;
  category: string;
  source: string;
  amount: number;
  notes?: string;
}

export interface ExpenseRecord extends BaseRecord {
  date: string;
  category: string;
  description: string;
  amount: number;
}

export interface MealRecord extends BaseRecord {
  date: string;
  time?: string; // HH:mm
  mealType: "breakfast" | "lunch" | "dinner" | "snack" | "other";
  category: string;
  title: string;
  description?: string;
  notes?: string;
  assignedTo?: ProfileId | "both";
}

export interface BasePhotoRecord extends BaseRecord {
  fileName: string;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
  caption?: string;
  thumbnailDataUrl?: string;
  blob: Blob;
}

export interface MealPhotoRecord extends BasePhotoRecord {
  mealId: string;
}

export interface ScreenTimeLogRecord extends BaseRecord {
  date: string;
  category: string;
  minutes: number;
}

export interface MemoryRecord extends BaseRecord {
  date: string;
  time?: string; // HH:mm
  category: string;
  title: string;
  caption?: string;
  story: string;
  isSpecialMoment?: boolean;
  assignedTo?: ProfileId | "both";
}

export interface MemoryPhotoRecord extends BasePhotoRecord {
  memoryId: string;
}

export interface JournalEntryRecord extends BaseRecord {
  date: string;
  category: string;
  title: string;
  content: string;
  mood?: string;
}

export interface JournalPhotoRecord extends BasePhotoRecord {
  journalEntryId: string;
}

export interface GratitudeEntryRecord extends BaseRecord {
  date: string;
  category: string;
  items: string[];
}

export interface DailyQuoteRecord extends BaseRecord {
  date: string;
  category: string;
  quote: string;
  author: string;
  isFavorite: boolean;
}

export interface AchievementRecord extends BaseRecord {
  code: string;
  category: string;
  title: string;
  description: string;
  unlockedAt: string;
  profileId?: ProfileId;
  icon?: string;
  sourceMetric?: number;
}

export interface NotificationRecord extends BaseRecord {
  date: string;
  category: string;
  title: string;
  message: string;
  targetProfileId: ProfileId | "both";
  read: boolean;
  dedupeKey?: string;
  sourceId?: string;
  sourceHref?: string;
}

export interface CalendarEventRecord extends BaseRecord {
  date: string;
  startTime?: string;
  endTime?: string;
  category: string;
  title: string;
  description?: string;
  isImportant?: boolean;
  assignedTo?: ProfileId | "both";
  notes?: string;
}

export const STORE_SCHEMAS_V1: Record<string, string> = {
  profiles: "id, gender, updatedAt",
  habits: "id, createdBy, visibility, category, archived, updatedAt",
  habitLogs: "id, habitId, date, [habitId+date], createdBy, visibility, updatedAt",
  tasks: "id, date, dueDate, completed, priority, category, assignedTo, createdBy, visibility, updatedAt",
  assignments: "id, dueDate, status, course, category, createdBy, visibility, updatedAt",
  goals: "id, month, category, completed, createdBy, visibility, updatedAt",
  goalProgress: "id, goalId, date, createdBy, visibility, updatedAt",
  bibleReadings: "id, date, book, createdBy, visibility, updatedAt",
  bibleNotes: "id, date, passage, category, createdBy, visibility, updatedAt",
  savedVerses: "id, reference, category, createdBy, visibility, updatedAt",
  prayerRequests: "id, answered, category, createdBy, visibility, updatedAt",
  prayerUpdates: "id, prayerRequestId, date, createdBy, visibility, updatedAt",
  focusSessions: "id, sessionType, category, date, startedAt, createdBy, visibility, updatedAt",
  healthLogs: "id, date, category, createdBy, visibility, updatedAt",
  stepLogs: "id, date, [date+createdBy], createdBy, visibility, updatedAt",
  waterLogs: "id, date, [date+createdBy], createdBy, visibility, updatedAt",
  sleepLogs: "id, date, [date+createdBy], createdBy, visibility, updatedAt",
  earnings: "id, date, category, source, createdBy, visibility, updatedAt",
  expenses: "id, date, category, createdBy, visibility, updatedAt",
  meals: "id, date, mealType, category, createdBy, visibility, updatedAt",
  mealPhotos: "id, mealId, createdBy, visibility, createdAt, updatedAt",
  screenTimeLogs: "id, date, category, [date+createdBy], createdBy, visibility, updatedAt",
  memories: "id, date, category, createdBy, visibility, updatedAt",
  memoryPhotos: "id, memoryId, createdBy, visibility, createdAt, updatedAt",
  journalEntries: "id, date, category, mood, createdBy, visibility, updatedAt",
  journalPhotos: "id, journalEntryId, createdBy, visibility, createdAt, updatedAt",
  gratitudeEntries: "id, date, category, createdBy, visibility, updatedAt",
  dailyQuotes: "id, date, category, isFavorite, createdBy, visibility, updatedAt",
  achievements: "id, code, category, unlockedAt, createdBy, visibility, updatedAt",
  notifications: "id, read, category, date, targetProfileId, createdBy, visibility, updatedAt",
  calendarEvents: "id, date, category, createdBy, visibility, updatedAt",
};

export const STORE_SCHEMAS_V2: Record<string, string> = {
  ...STORE_SCHEMAS_V1,
  // v2 adds compound index on [createdBy+visibility] for faster private/shared queries
  tasks:
    "id, date, dueDate, completed, priority, category, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
  habits:
    "id, createdBy, visibility, [createdBy+visibility], category, archived, updatedAt",
  goals:
    "id, month, category, completed, createdBy, visibility, [createdBy+visibility], updatedAt",
  memories:
    "id, date, category, createdBy, visibility, [createdBy+visibility], updatedAt",
  journalEntries:
    "id, date, category, mood, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V3: Record<string, string> = {
  ...STORE_SCHEMAS_V2,
  tasks:
    "id, date, dueDate, completed, priority, category, assignedTo, recurrence, createdBy, visibility, [createdBy+visibility], updatedAt",
  assignments:
    "id, dueDate, startDate, status, course, category, assignedTo, priority, createdBy, visibility, updatedAt",
  goals:
    "id, month, startDate, targetDate, category, assignedTo, completed, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V4: Record<string, string> = {
  ...STORE_SCHEMAS_V3,
  habits:
    "id, createdBy, visibility, [createdBy+visibility], category, assignedTo, frequency, startDate, archived, updatedAt",
  habitLogs:
    "id, habitId, date, [habitId+date], [habitId+date+createdBy], createdBy, visibility, updatedAt",
};

export const STORE_SCHEMAS_V5: Record<string, string> = {
  ...STORE_SCHEMAS_V4,
  bibleReadingPlans:
    "id, templateKey, status, startDate, targetDate, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
  bibleReadings:
    "id, planId, date, book, completed, assignedTo, [planId+date], createdBy, visibility, [createdBy+visibility], updatedAt",
  bibleNotes:
    "id, date, book, passage, category, linkedVerseId, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
  savedVerses:
    "id, reference, book, date, category, isFavorite, isPromise, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V6: Record<string, string> = {
  ...STORE_SCHEMAS_V5,
  bibleTranslations:
    "id, code, licenseStatus, offlinePermitted, isAvailable, updatedAt",
  bibleChapters:
    "id, translationCode, book, bookOrder, testament, chapter, [translationCode+book+chapter], [translationCode+testament], updatedAt",
  bibleVerseAnnotations:
    "id, translationCode, book, chapter, verse, [translationCode+book+chapter], [book+chapter+verse], highlightColor, bookmarked, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V7: Record<string, string> = {
  ...STORE_SCHEMAS_V6,
  prayerRequests:
    "id, answered, status, priority, category, createdDate, targetDate, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
  prayerUpdates:
    "id, prayerRequestId, date, marksAnswered, createdBy, visibility, [createdBy+visibility], updatedAt",
  prayerLogs:
    "id, date, scopeKey, prayerRequestId, [scopeKey+date+createdBy], completed, createdBy, visibility, [createdBy+visibility], updatedAt",
  prayerJournalEntries:
    "id, date, entryType, category, linkedPrayerId, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V8: Record<string, string> = {
  ...STORE_SCHEMAS_V7,
  focusSessions:
    "id, status, activityType, sessionType, category, subject, date, startedAt, endedAt, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
};

export const STORE_SCHEMAS_V9: Record<string, string> = {
  ...STORE_SCHEMAS_V8,
  calendarEvents:
    "id, date, category, assignedTo, createdBy, visibility, [createdBy+visibility], updatedAt",
  achievements:
    "id, code, category, profileId, [code+profileId], unlockedAt, createdBy, visibility, [createdBy+visibility], updatedAt",
  notifications:
    "id, read, category, date, targetProfileId, dedupeKey, createdBy, visibility, [createdBy+visibility], updatedAt",
};
