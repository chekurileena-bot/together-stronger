import type { NewDomainInput } from "../../lib/database/repositories/base.repository.ts";
import type {
  BibleReadingPlanTemplateKey,
  BibleReadingRecord,
  ProfileId,
} from "../../lib/database/schema.ts";
import {
  BIBLE_BOOKS,
  daysBetweenIsoDates,
  shiftBibleDateIso,
} from "./bible-books.ts";

export interface ReadingPlanTemplateMeta {
  key: BibleReadingPlanTemplateKey;
  title: string;
  description: string;
  defaultDays: number;
  books: string[];
}

export const READING_PLAN_TEMPLATES: ReadingPlanTemplateMeta[] = [
  {
    key: "one_year",
    title: "Read the Bible in One Year",
    description:
      "Walk through all 66 books of the Old and New Testaments across 365 daily readings.",
    defaultDays: 365,
    books: BIBLE_BOOKS.map((b) => b.name),
  },
  {
    key: "nt_90_days",
    title: "New Testament in 90 Days",
    description:
      "Read from Matthew to Revelation in 90 days at roughly three chapters per day.",
    defaultDays: 90,
    books: BIBLE_BOOKS.filter((b) => b.testament === "new").map((b) => b.name),
  },
  {
    key: "psalms_proverbs",
    title: "Psalms and Proverbs",
    description:
      "Daily worship and wisdom through all 150 Psalms and 31 chapters of Proverbs.",
    defaultDays: 90,
    books: ["Psalms", "Proverbs"],
  },
  {
    key: "custom",
    title: "Custom Reading Plan",
    description:
      "Choose your own Bible books, duration, and daily pace together.",
    defaultDays: 30,
    books: ["John", "Romans"],
  },
];

export function getTemplateMeta(
  key: BibleReadingPlanTemplateKey,
): ReadingPlanTemplateMeta {
  return (
    READING_PLAN_TEMPLATES.find((t) => t.key === key) ??
    READING_PLAN_TEMPLATES[3]
  );
}

interface ChapterUnit {
  book: string;
  chapter: number;
}

/**
 * Generates deterministic daily reading assignments for a plan without inventing scripture text.
 */
export function generatePlanSchedule(input: {
  templateKey: BibleReadingPlanTemplateKey;
  startDate: string;
  targetDate: string;
  booksIncluded?: string[];
  assignedTo: ProfileId | "both";
}): Array<Omit<NewDomainInput<BibleReadingRecord>, "planId">> {
  const template = getTemplateMeta(input.templateKey);
  const selectedBookNames =
    input.booksIncluded && input.booksIncluded.length > 0
      ? input.booksIncluded
      : template.books;

  const bookLookup = new Map(BIBLE_BOOKS.map((b) => [b.name, b]));
  const units: ChapterUnit[] = [];

  for (const name of selectedBookNames) {
    const meta = bookLookup.get(name);
    const totalChapters = meta ? meta.chapters : 1;
    for (let ch = 1; ch <= totalChapters; ch += 1) {
      units.push({ book: name, chapter: ch });
    }
  }

  if (units.length === 0) {
    return [];
  }

  const rawSpan = daysBetweenIsoDates(input.startDate, input.targetDate) + 1;
  const totalDays = Math.max(1, Math.min(rawSpan, units.length));
  const readings: Array<Omit<NewDomainInput<BibleReadingRecord>, "planId">> =
    [];

  let cursor = 0;
  for (let dayIdx = 0; dayIdx < totalDays && cursor < units.length; dayIdx += 1) {
    const remainingUnits = units.length - cursor;
    const remainingDays = totalDays - dayIdx;
    const countToday = Math.ceil(remainingUnits / remainingDays);
    const slice = units.slice(cursor, cursor + countToday);
    cursor += slice.length;

    const date = shiftBibleDateIso(input.startDate, dayIdx);

    // Group contiguous chapters per book so cross-book transitions get clear assignments
    const groupedByBook = new Map<string, number[]>();
    for (const unit of slice) {
      const existing = groupedByBook.get(unit.book) ?? [];
      existing.push(unit.chapter);
      groupedByBook.set(unit.book, existing);
    }

    for (const [book, chapters] of groupedByBook.entries()) {
      const minCh = chapters[0];
      const maxCh = chapters[chapters.length - 1];
      const chapterLabel =
        minCh === maxCh ? `${minCh}` : `${minCh}-${maxCh}`;

      readings.push({
        date,
        book,
        chapters: chapterLabel,
        verseRange: "",
        durationMinutes: 0,
        reflection: "",
        dayNumber: dayIdx + 1,
        completed: false,
        completedAt: null,
        assignedTo: input.assignedTo,
      });
    }
  }

  return readings;
}

export function isBibleRecordRelevantToProfile(
  record: { assignedTo?: ProfileId | "both" },
  profileId: ProfileId,
): boolean {
  if (!record.assignedTo || record.assignedTo === "both") return true;
  return record.assignedTo === profileId;
}

export interface BibleReadingStats {
  totalReadings: number;
  totalCompleted: number;
  totalRemaining: number;
  dailyCompleted: number;
  dailyTotal: number;
  dailyPercent: number;
  weeklyCompleted: number;
  weeklyTotal: number;
  weeklyPercent: number;
  overallPercent: number;
  currentStreak: number;
  totalMinutes: number;
}

export function computeReadingStats(
  readings: BibleReadingRecord[],
  selectedDate: string,
  planIdFilter: string | "all" = "all",
): BibleReadingStats {
  const scoped =
    planIdFilter === "all"
      ? readings
      : readings.filter((r) => r.planId === planIdFilter);

  const isDone = (r: BibleReadingRecord) => r.completed !== false;

  const totalReadings = scoped.length;
  const totalCompleted = scoped.filter(isDone).length;
  const totalRemaining = Math.max(0, totalReadings - totalCompleted);

  const dayRows = scoped.filter((r) => r.date.slice(0, 10) === selectedDate);
  const dailyTotal = dayRows.length;
  const dailyCompleted = dayRows.filter(isDone).length;

  const weekStart = shiftBibleDateIso(selectedDate, -6);
  const weekRows = scoped.filter((r) => {
    const day = r.date.slice(0, 10);
    return day >= weekStart && day <= selectedDate;
  });
  const weeklyTotal = weekRows.length;
  const weeklyCompleted = weekRows.filter(isDone).length;

  const pct = (done: number, total: number) =>
    total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  // Reading streak counts consecutive days with at least 1 completed reading
  // up through selectedDate (or yesterday if selectedDate isn't finished yet)
  const completedDates = new Set(
    readings
      .filter(isDone)
      .map((r) => (r.date ? r.date.slice(0, 10) : "")),
  );

  let currentStreak = 0;
  if (completedDates.size > 0) {
    let cursor = completedDates.has(selectedDate)
      ? selectedDate
      : shiftBibleDateIso(selectedDate, -1);
    while (completedDates.has(cursor)) {
      currentStreak += 1;
      cursor = shiftBibleDateIso(cursor, -1);
    }
  }

  const totalMinutes = scoped
    .filter(isDone)
    .reduce((sum, r) => sum + (r.durationMinutes || 0), 0);

  return {
    totalReadings,
    totalCompleted,
    totalRemaining,
    dailyCompleted,
    dailyTotal,
    dailyPercent: pct(dailyCompleted, dailyTotal),
    weeklyCompleted,
    weeklyTotal,
    weeklyPercent: pct(weeklyCompleted, weeklyTotal),
    overallPercent: pct(totalCompleted, totalReadings),
    currentStreak,
    totalMinutes,
  };
}

export function splitReadingsByTimeline(
  readings: BibleReadingRecord[],
  selectedDate: string,
): {
  today: BibleReadingRecord[];
  upcoming: BibleReadingRecord[];
  history: BibleReadingRecord[];
} {
  const today: BibleReadingRecord[] = [];
  const upcoming: BibleReadingRecord[] = [];
  const history: BibleReadingRecord[] = [];

  for (const r of readings) {
    const day = r.date.slice(0, 10);
    if (day === selectedDate) {
      today.push(r);
    } else if (day > selectedDate) {
      upcoming.push(r);
    }

    if (day < selectedDate || r.completed !== false) {
      history.push(r);
    }
  }

  today.sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0));
  upcoming.sort((a, b) => a.date.localeCompare(b.date));
  history.sort((a, b) => {
    const dateDiff = b.date.localeCompare(a.date);
    return dateDiff !== 0 ? dateDiff : b.updatedAt.localeCompare(a.updatedAt);
  });

  return { today, upcoming, history };
}
