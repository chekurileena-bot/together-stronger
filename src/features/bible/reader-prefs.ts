export type ReaderFontSize = "sm" | "md" | "lg" | "xl";
export type ReaderLineSpacing = "compact" | "comfortable" | "relaxed";
export type ReaderThemeMode = "light" | "dark";

export interface BibleReaderPreferences {
  translationCode: string;
  lastBook: string;
  lastChapter: number;
  fontSize: ReaderFontSize;
  lineSpacing: ReaderLineSpacing;
  themeMode: ReaderThemeMode;
}

const READER_PREFS_KEY = "together-stronger:bible-reader-prefs:v1";

export const DEFAULT_READER_PREFS: BibleReaderPreferences = {
  translationCode: "WEB",
  lastBook: "Genesis",
  lastChapter: 1,
  fontSize: "md",
  lineSpacing: "comfortable",
  themeMode: "light",
};

export function readBibleReaderPreferences(): BibleReaderPreferences {
  if (typeof globalThis === "undefined") return DEFAULT_READER_PREFS;
  try {
    const raw = globalThis.localStorage?.getItem(READER_PREFS_KEY);
    if (!raw) return DEFAULT_READER_PREFS;
    const parsed = JSON.parse(raw) as Partial<BibleReaderPreferences>;
    return {
      translationCode: parsed.translationCode || "WEB",
      lastBook: parsed.lastBook || "Genesis",
      lastChapter:
        typeof parsed.lastChapter === "number" && parsed.lastChapter >= 1
          ? parsed.lastChapter
          : 1,
      fontSize:
        parsed.fontSize === "sm" ||
        parsed.fontSize === "md" ||
        parsed.fontSize === "lg" ||
        parsed.fontSize === "xl"
          ? parsed.fontSize
          : "md",
      lineSpacing:
        parsed.lineSpacing === "compact" ||
        parsed.lineSpacing === "comfortable" ||
        parsed.lineSpacing === "relaxed"
          ? parsed.lineSpacing
          : "comfortable",
      themeMode: parsed.themeMode === "dark" ? "dark" : "light",
    };
  } catch {
    return DEFAULT_READER_PREFS;
  }
}

export function saveBibleReaderPreferences(
  patch: Partial<BibleReaderPreferences>,
): BibleReaderPreferences {
  const next: BibleReaderPreferences = {
    ...readBibleReaderPreferences(),
    ...patch,
  };
  if (typeof globalThis !== "undefined") {
    try {
      globalThis.localStorage?.setItem(READER_PREFS_KEY, JSON.stringify(next));
    } catch {
      // Ignore SSR or private browsing storage blocks
    }
  }
  return next;
}
