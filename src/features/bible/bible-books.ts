export interface BibleBookMeta {
  name: string;
  testament: "old" | "new";
  chapters: number;
}

export const BIBLE_BOOKS: BibleBookMeta[] = [
  // Old Testament (39)
  { name: "Genesis", testament: "old", chapters: 50 },
  { name: "Exodus", testament: "old", chapters: 40 },
  { name: "Leviticus", testament: "old", chapters: 27 },
  { name: "Numbers", testament: "old", chapters: 36 },
  { name: "Deuteronomy", testament: "old", chapters: 34 },
  { name: "Joshua", testament: "old", chapters: 24 },
  { name: "Judges", testament: "old", chapters: 21 },
  { name: "Ruth", testament: "old", chapters: 4 },
  { name: "1 Samuel", testament: "old", chapters: 31 },
  { name: "2 Samuel", testament: "old", chapters: 24 },
  { name: "1 Kings", testament: "old", chapters: 22 },
  { name: "2 Kings", testament: "old", chapters: 25 },
  { name: "1 Chronicles", testament: "old", chapters: 29 },
  { name: "2 Chronicles", testament: "old", chapters: 36 },
  { name: "Ezra", testament: "old", chapters: 10 },
  { name: "Nehemiah", testament: "old", chapters: 13 },
  { name: "Esther", testament: "old", chapters: 10 },
  { name: "Job", testament: "old", chapters: 42 },
  { name: "Psalms", testament: "old", chapters: 150 },
  { name: "Proverbs", testament: "old", chapters: 31 },
  { name: "Ecclesiastes", testament: "old", chapters: 12 },
  { name: "Song of Solomon", testament: "old", chapters: 8 },
  { name: "Isaiah", testament: "old", chapters: 66 },
  { name: "Jeremiah", testament: "old", chapters: 52 },
  { name: "Lamentations", testament: "old", chapters: 5 },
  { name: "Ezekiel", testament: "old", chapters: 48 },
  { name: "Daniel", testament: "old", chapters: 12 },
  { name: "Hosea", testament: "old", chapters: 14 },
  { name: "Joel", testament: "old", chapters: 3 },
  { name: "Amos", testament: "old", chapters: 9 },
  { name: "Obadiah", testament: "old", chapters: 1 },
  { name: "Jonah", testament: "old", chapters: 4 },
  { name: "Micah", testament: "old", chapters: 7 },
  { name: "Nahum", testament: "old", chapters: 3 },
  { name: "Habakkuk", testament: "old", chapters: 3 },
  { name: "Zephaniah", testament: "old", chapters: 3 },
  { name: "Haggai", testament: "old", chapters: 2 },
  { name: "Zechariah", testament: "old", chapters: 14 },
  { name: "Malachi", testament: "old", chapters: 4 },
  // New Testament (27)
  { name: "Matthew", testament: "new", chapters: 28 },
  { name: "Mark", testament: "new", chapters: 16 },
  { name: "Luke", testament: "new", chapters: 24 },
  { name: "John", testament: "new", chapters: 21 },
  { name: "Acts", testament: "new", chapters: 28 },
  { name: "Romans", testament: "new", chapters: 16 },
  { name: "1 Corinthians", testament: "new", chapters: 16 },
  { name: "2 Corinthians", testament: "new", chapters: 13 },
  { name: "Galatians", testament: "new", chapters: 6 },
  { name: "Ephesians", testament: "new", chapters: 6 },
  { name: "Philippians", testament: "new", chapters: 4 },
  { name: "Colossians", testament: "new", chapters: 4 },
  { name: "1 Thessalonians", testament: "new", chapters: 5 },
  { name: "2 Thessalonians", testament: "new", chapters: 3 },
  { name: "1 Timothy", testament: "new", chapters: 6 },
  { name: "2 Timothy", testament: "new", chapters: 4 },
  { name: "Titus", testament: "new", chapters: 3 },
  { name: "Philemon", testament: "new", chapters: 1 },
  { name: "Hebrews", testament: "new", chapters: 13 },
  { name: "James", testament: "new", chapters: 5 },
  { name: "1 Peter", testament: "new", chapters: 5 },
  { name: "2 Peter", testament: "new", chapters: 3 },
  { name: "1 John", testament: "new", chapters: 5 },
  { name: "2 John", testament: "new", chapters: 1 },
  { name: "3 John", testament: "new", chapters: 1 },
  { name: "Jude", testament: "new", chapters: 1 },
  { name: "Revelation", testament: "new", chapters: 22 },
];

export const BIBLE_NOTE_CATEGORIES = [
  "Bible Study",
  "Sermon Notes",
  "Personal Reflection",
  "Lessons Learned",
  "Questions",
  "Other",
] as const;

export const VERSE_CATEGORIES = [
  "Promise",
  "Faith",
  "Peace",
  "Strength",
  "Wisdom",
  "Love",
  "Hope",
  "Gratitude",
  "Other",
] as const;

export function getBibleLocalDateIso(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function shiftBibleDateIso(dateIso: string, deltaDays: number): string {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return getBibleLocalDateIso(dt);
}

export function daysBetweenIsoDates(startIso: string, endIso: string): number {
  const [sy, sm, sd] = startIso.split("-").map(Number);
  const [ey, em, ed] = endIso.split("-").map(Number);
  const start = Date.UTC(sy, (sm || 1) - 1, sd || 1);
  const end = Date.UTC(ey, (em || 1) - 1, ed || 1);
  return Math.round((end - start) / 86_400_000);
}

export function parseBibleReference(rawReference: string): {
  book: string;
  chapter: number | null;
  startVerse: number | null;
  endVerse: number | null;
} {
  const trimmed = rawReference.trim();
  if (!trimmed) {
    return { book: "", chapter: null, startVerse: null, endVerse: null };
  }

  const match = /^((?:[1-3]\s+)?[A-Za-z][A-Za-z\s]*?)(?:\s+(\d+)(?::(\d+)(?:-(\d+))?)?)?$/.exec(
    trimmed,
  );
  if (!match) {
    return { book: trimmed, chapter: null, startVerse: null, endVerse: null };
  }

  const rawBook = match[1].trim();
  const matchedBook = BIBLE_BOOKS.find(
    (b) => b.name.toLowerCase() === rawBook.toLowerCase(),
  );

  return {
    book: matchedBook ? matchedBook.name : rawBook,
    chapter: match[2] ? Number(match[2]) : null,
    startVerse: match[3] ? Number(match[3]) : null,
    endVerse: match[4] ? Number(match[4]) : null,
  };
}

export function formatBibleReference(
  book: string,
  chapter?: number | null,
  startVerse?: number | null,
  endVerse?: number | null,
): string {
  const cleanBook = book.trim();
  if (!cleanBook) return "";
  if (!chapter || chapter <= 0) return cleanBook;
  if (!startVerse || startVerse <= 0) return `${cleanBook} ${chapter}`;
  if (!endVerse || endVerse <= startVerse) {
    return `${cleanBook} ${chapter}:${startVerse}`;
  }
  return `${cleanBook} ${chapter}:${startVerse}-${endVerse}`;
}
