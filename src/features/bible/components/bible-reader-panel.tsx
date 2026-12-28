"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  BookMarked,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  KeyRound,
  Loader2,
  Moon,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  Sparkles,
  Square,
  Sun,
  Timer,
  Trophy,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  formatSecondsToHhMmSs,
  resolveSessionStatus,
} from "@/features/focus/logic";
import { useLiveElapsedSeconds } from "@/features/focus/use-live-elapsed";
import { useLiveQuery } from "@/hooks/use-live-query";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import { sessionsRepository } from "@/lib/database/repositories/sessions.repository";
import type {
  BibleNoteRecord,
  BibleReadingRecord,
  BibleVerseAnnotationRecord,
  FocusSessionRecord,
  SavedVerseRecord,
  VerseHighlightColor,
} from "@/lib/database/schema";
import { cn } from "@/lib/utils";
import {
  formatBibleReference,
  getBibleLocalDateIso,
  parseBibleReference,
} from "../bible-books";
import {
  getTranslationAvailabilityStatus,
  installOfficialWebBibleOffline,
  loadBibleChapter,
  searchAvailableBibleText,
} from "../content/niv-provider";
import {
  getTranslationMetadata,
  TRANSLATION_CATALOG,
} from "../content/translations";
import type {
  BibleChapterResult,
  BibleTextSearchHit,
  LicensedImportProgress,
  TranslationAvailabilityStatus,
} from "../content/types";
import {
  findBibleBookMeta,
  getBooksByTestament,
  getCanonChapterProgress,
  getChapterKey,
  getNextChapterLocation,
  getPreviousChapterLocation,
  parseVerseRangeSet,
  type BibleContinuationState,
} from "../reader-logic";
import {
  readBibleReaderPreferences,
  saveBibleReaderPreferences,
  type BibleReaderPreferences,
  type ReaderFontSize,
  type ReaderLineSpacing,
} from "../reader-prefs";
import { BibleNoteDialog } from "./bible-note-dialog";
import { LicensedContentDialog } from "./licensed-content-dialog";

interface BibleReaderPanelProps {
  book: string;
  chapter: number;
  targetVerseRange?: string;
  activePlanReading?: BibleReadingRecord | null;
  continuation: BibleContinuationState;
  onNavigateChapter: (book: string, chapter: number) => void;
}

const HIGHLIGHT_SWATCHES: Array<{
  key: VerseHighlightColor;
  label: string;
  swatchClass: string;
  rowLightClass: string;
  rowDarkClass: string;
}> = [
  {
    key: "pink",
    label: "Pink",
    swatchClass: "bg-pastel-pink",
    rowLightClass: "bg-pastel-pink/55",
    rowDarkClass: "bg-[#5B2E3C]/50",
  },
  {
    key: "lavender",
    label: "Lavender",
    swatchClass: "bg-pastel-lavender",
    rowLightClass: "bg-pastel-lavender/55",
    rowDarkClass: "bg-[#3F355C]/55",
  },
  {
    key: "blue",
    label: "Blue",
    swatchClass: "bg-pastel-blue",
    rowLightClass: "bg-pastel-blue/55",
    rowDarkClass: "bg-[#253F5D]/55",
  },
  {
    key: "mint",
    label: "Mint",
    swatchClass: "bg-pastel-mint",
    rowLightClass: "bg-pastel-mint/55",
    rowDarkClass: "bg-[#214B3C]/55",
  },
  {
    key: "cream",
    label: "Cream",
    swatchClass: "bg-pastel-cream",
    rowLightClass: "bg-pastel-cream/85",
    rowDarkClass: "bg-[#4A4331]/55",
  },
  {
    key: "peach",
    label: "Peach",
    swatchClass: "bg-pastel-peach",
    rowLightClass: "bg-pastel-peach/65",
    rowDarkClass: "bg-[#593A27]/55",
  },
];

const FONT_SIZE_CLASS: Record<ReaderFontSize, string> = {
  sm: "text-sm",
  md: "text-base",
  lg: "text-lg",
  xl: "text-xl",
};

const LINE_SPACING_CLASS: Record<ReaderLineSpacing, string> = {
  compact: "leading-relaxed",
  comfortable: "leading-loose",
  relaxed: "leading-[2.1]",
};

export function BibleReaderPanel({
  book,
  chapter,
  targetVerseRange,
  activePlanReading,
  continuation,
  onNavigateChapter,
}: BibleReaderPanelProps) {
  const settings = useLocalSettings();
  const activeProfileId = settings.activeProfileId;

  const [prefs, setPrefs] = useState<BibleReaderPreferences>(() =>
    readBibleReaderPreferences(),
  );
  const translationCode = prefs.translationCode || "WEB";
  const initialMeta = getTranslationMetadata(translationCode);

  const bookMeta = findBibleBookMeta(book);
  const oldTestamentBooks = getBooksByTestament("old");
  const newTestamentBooks = getBooksByTestament("new");
  const [manualTestamentTab, setManualTestamentTab] = useState<{
    book: string;
    testament: "old" | "new";
  } | null>(null);
  const testamentTab =
    manualTestamentTab?.book === bookMeta.name
      ? manualTestamentTab.testament
      : bookMeta.testament;

  const [markingChapter, setMarkingChapter] = useState(false);

  const [referenceInput, setReferenceInput] = useState("");
  const [verseJumpInput, setVerseJumpInput] = useState("");
  const [focusedVerse, setFocusedVerse] = useState<number | null>(null);
  const [selectedVerse, setSelectedVerse] = useState<number | null>(null);

  const [textSearchQuery, setTextSearchQuery] = useState("");
  const [licensedDialogOpen, setLicensedDialogOpen] = useState(false);
  const [noteDialogOpen, setNoteDialogOpen] = useState(false);
  const [noteVerseNumber, setNoteVerseNumber] = useState<number | null>(null);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [webInstalling, setWebInstalling] = useState(false);
  const [webInstallProgress, setWebInstallProgress] =
    useState<LicensedImportProgress | null>(null);
  const [webInstallError, setWebInstallError] = useState<string | null>(null);

  const highlightedRangeSet = parseVerseRangeSet(targetVerseRange);
  const prevTarget = getPreviousChapterLocation(bookMeta.name, chapter);
  const nextTarget = getNextChapterLocation(bookMeta.name, chapter);
  const canonProgress = getCanonChapterProgress(bookMeta.name, chapter);

  const { data: translationStatus } = useLiveQuery<TranslationAvailabilityStatus>(
    () => getTranslationAvailabilityStatus(translationCode),
    [translationCode],
    {
      metadata: initialMeta,
      licenseStatus: initialMeta.requiresAuthorization
        ? "unlicensed"
        : "public_domain",
      offlinePermitted: !initialMeta.requiresAuthorization,
      providerType: "none",
      importedChaptersCount: 0,
      isAvailable: false,
      statusMessage: `Checking ${initialMeta.shortName} availability...`,
    },
  );

  const { data: chapterResult } = useLiveQuery<BibleChapterResult>(
    () =>
      loadBibleChapter(translationCode, bookMeta.name, chapter, {
        profileId: activeProfileId,
      }),
    [translationCode, bookMeta.name, chapter, activeProfileId],
    {
      status: "authorization_required",
      translationCode,
      book: bookMeta.name,
      chapter,
      verses: [],
      offlineCached: false,
      offlinePermitted: false,
    },
  );

  const { data: chapterAnnotations } = useLiveQuery<BibleVerseAnnotationRecord[]>(
    () =>
      bibleRepository.listAnnotationsForChapter(
        translationCode,
        bookMeta.name,
        chapter,
        activeProfileId,
      ),
    [translationCode, bookMeta.name, chapter, activeProfileId],
    [],
  );

  const { data: allBookmarks } = useLiveQuery<BibleVerseAnnotationRecord[]>(
    async () => {
      const all = await bibleRepository.bibleVerseAnnotations.list(
        activeProfileId,
      );
      return all.filter(
        (a) =>
          a.bookmarked &&
          a.translationCode.toUpperCase() === translationCode.toUpperCase(),
      );
    },
    [activeProfileId, translationCode],
    [],
  );

  const { data: savedVersesData } = useLiveQuery<SavedVerseRecord[]>(
    () => bibleRepository.savedVerses.list(activeProfileId),
    [activeProfileId],
    [],
  );

  const { data: chapterNotes } = useLiveQuery<BibleNoteRecord[]>(
    async () => {
      const notes = await bibleRepository.bibleNotes.list(activeProfileId);
      return notes.filter(
        (n) =>
          (n.book || "").toLowerCase() === bookMeta.name.toLowerCase() &&
          (n.chapter == null || n.chapter === chapter),
      );
    },
    [activeProfileId, bookMeta.name, chapter],
    [],
  );

  const { data: activeFocusSession } = useLiveQuery<FocusSessionRecord | null>(
    () => sessionsRepository.getActiveFocusSession(),
    [],
    null,
  );
  const activeElapsedSeconds = useLiveElapsedSeconds(activeFocusSession);
  const [bibleTimerError, setBibleTimerError] = useState<string | null>(null);

  async function handleStartBibleStudyTimer() {
    setBibleTimerError(null);
    try {
      await sessionsRepository.startFocusSession(
        {
          title: `Bible Study: ${bookMeta.name} ${chapter}`,
          subject: `${bookMeta.name} ${chapter}`,
          activityType: "Bible Study",
          assignedTo: activeProfileId,
        },
        { profileId: activeProfileId, visibility: "shared" },
      );
    } catch (err) {
      setBibleTimerError(
        err instanceof Error
          ? err.message
          : "A focus session is already running.",
      );
    }
  }

  const { data: textSearchHits } = useLiveQuery<BibleTextSearchHit[]>(
    () => searchAvailableBibleText(translationCode, textSearchQuery),
    [translationCode, textSearchQuery],
    [],
  );

  const annotationsByVerse = new Map<number, BibleVerseAnnotationRecord>();
  for (const ann of chapterAnnotations) {
    annotationsByVerse.set(ann.verse, ann);
  }

  function updateReaderPrefs(patch: Partial<BibleReaderPreferences>) {
    const next = saveBibleReaderPreferences(patch);
    setPrefs(next);
  }

  function navigateTo(nextBook: string, nextChapter: number, nextVerse?: number) {
    const targetMeta = findBibleBookMeta(nextBook);
    const boundedChapter = Math.max(
      1,
      Math.min(nextChapter, targetMeta.chapters),
    );
    setManualTestamentTab({
      book: targetMeta.name,
      testament: targetMeta.testament,
    });
    setSelectedVerse(nextVerse ?? null);
    setFocusedVerse(nextVerse ?? null);
    updateReaderPrefs({
      lastBook: targetMeta.name,
      lastChapter: boundedChapter,
    });
    onNavigateChapter(targetMeta.name, boundedChapter);
  }

  async function handleMarkCurrentChapterCompleted() {
    setMarkingChapter(true);
    try {
      await bibleRepository.markChapterCompleted(
        {
          book: bookMeta.name,
          chapter,
        },
        activeProfileId,
      );
      const nextChapterAfterThis = getNextChapterLocation(bookMeta.name, chapter);
      setStatusToast(
        nextChapterAfterThis
          ? `Marked ${bookMeta.name} ${chapter} as completed! Next unread: ${nextChapterAfterThis.book} ${nextChapterAfterThis.chapter}.`
          : `Congratulations! You completed ${bookMeta.name} ${chapter} — the final chapter of the Bible!`,
      );
    } finally {
      setMarkingChapter(false);
    }
  }

  async function handleUnmarkCurrentChapter() {
    setMarkingChapter(true);
    try {
      await bibleRepository.unmarkChapterCompleted(
        bookMeta.name,
        chapter,
        activeProfileId,
      );
      setStatusToast(`Removed completion mark for ${bookMeta.name} ${chapter}.`);
    } finally {
      setMarkingChapter(false);
    }
  }

  function handleReferenceJump(rawRef: string) {
    const parsed = parseBibleReference(rawRef);
    if (!parsed.book) return;
    const meta = findBibleBookMeta(parsed.book);
    navigateTo(meta.name, parsed.chapter ?? 1, parsed.startVerse ?? undefined);
    setReferenceInput("");
  }

  function handleVerseJump(val: string) {
    const v = Number(val);
    if (!Number.isInteger(v) || v < 1) return;
    setFocusedVerse(v);
    setSelectedVerse(v);
  }

  async function handleSetHighlight(
    verseNum: number,
    color: VerseHighlightColor,
  ) {
    await bibleRepository.upsertVerseAnnotation(
      {
        translationCode,
        book: bookMeta.name,
        chapter,
        verse: verseNum,
        reference: formatBibleReference(bookMeta.name, chapter, verseNum),
        highlightColor: color,
      },
      { profileId: activeProfileId, visibility: "shared" },
    );
  }

  async function handleToggleBookmark(verseNum: number) {
    const existing = annotationsByVerse.get(verseNum);
    const nextBookmarked = !(existing?.bookmarked ?? false);
    await bibleRepository.upsertVerseAnnotation(
      {
        translationCode,
        book: bookMeta.name,
        chapter,
        verse: verseNum,
        reference: formatBibleReference(bookMeta.name, chapter, verseNum),
        bookmarked: nextBookmarked,
      },
      { profileId: activeProfileId, visibility: "shared" },
    );
    setStatusToast(
      nextBookmarked
        ? `Bookmarked ${bookMeta.name} ${chapter}:${verseNum}.`
        : `Removed bookmark for ${bookMeta.name} ${chapter}:${verseNum}.`,
    );
  }

  async function handleSaveToSavedVerses(verseNum: number, text: string) {
    const ref = formatBibleReference(bookMeta.name, chapter, verseNum);
    await bibleRepository.savedVerses.create(
      {
        reference: ref,
        text,
        translation: translationCode,
        category: "Promise",
        book: bookMeta.name,
        date: getBibleLocalDateIso(),
        isPromise: false,
        isFavorite: true,
        notes: "",
        assignedTo: "both",
      },
      { profileId: activeProfileId, visibility: "shared" },
    );
    setStatusToast(`Saved ${ref} (${translationCode}) to Saved Verses.`);
  }

  async function handleShareReference(verseNum?: number, text?: string) {
    const ref = verseNum
      ? formatBibleReference(bookMeta.name, chapter, verseNum)
      : `${bookMeta.name} ${chapter}`;
    const shareText = text ? `"${text}" — ${ref} (${translationCode})` : `${ref} (${translationCode})`;

    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: ref, text: shareText });
        setStatusToast(`Shared ${ref}.`);
        return;
      }
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        await navigator.clipboard.writeText(shareText);
        setStatusToast(`Copied ${ref} to clipboard.`);
      }
    } catch {
      // User dismissed native share dialog
    }
  }

  async function handleQuickInstallWeb() {
    setWebInstallError(null);
    setWebInstallProgress(null);
    setWebInstalling(true);
    try {
      const res = await installOfficialWebBibleOffline(
        { profileId: activeProfileId },
        (step) => setWebInstallProgress(step),
      );
      setWebInstallProgress(res);
      setStatusToast(
        `World English Bible installed offline (${res.completedCount} chapters across 66 books).`,
      );
    } catch (err) {
      setWebInstallError(
        err instanceof Error
          ? err.message
          : "WEB import interrupted. Progress was saved; click Retry to finish.",
      );
    } finally {
      setWebInstalling(false);
    }
  }

  async function handleTogglePlanReadingComplete() {
    if (!activePlanReading) return;
    const nextDone = activePlanReading.completed === false;
    await bibleRepository.toggleReadingCompleted(
      activePlanReading.id,
      nextDone,
      activeProfileId,
    );
    setStatusToast(
      nextDone
        ? `Completed ${activePlanReading.book} ${activePlanReading.chapters}!`
        : `Reopened ${activePlanReading.book} ${activePlanReading.chapters}.`,
    );
  }

  const isDarkReader = prefs.themeMode === "dark";
  const selectedVerseText =
    selectedVerse != null
      ? chapterResult.verses.find((v) => v.verse === selectedVerse)?.text
      : undefined;
  const isCurrentChapterCompleted = continuation.completedKeys.has(
    getChapterKey(bookMeta.name, chapter),
  );
  const activeProfileName = settings.profiles[activeProfileId].displayName;
  const isViewingResumeChapter =
    continuation.resumeLocation != null &&
    continuation.resumeLocation.book === bookMeta.name &&
    continuation.resumeLocation.chapter === chapter;

  return (
    <div className="space-y-4">
      {/* Automatic Reading Progress & Continuation Card */}
      <Card
        aria-label="Automatic Bible reading progress"
        className={cn(
          "rounded-3xl border border-border/70 shadow-[var(--shadow-card)]",
          continuation.isBibleCompleted
            ? "bg-gradient-to-br from-pastel-mint/70 via-pastel-cream/85 to-pastel-lavender/60 dark:bg-card"
            : "bg-gradient-to-br from-pastel-lavender/50 via-white/90 to-pastel-mint/45 dark:bg-card",
        )}
      >
        <CardContent className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="rounded-full bg-white/90 text-[#3B3054] dark:bg-background">
                  {activeProfileName} Reading Progress
                </Badge>
                {continuation.lastCompleted && isViewingResumeChapter ? (
                  <Badge className="rounded-full bg-pastel-mint text-[#1D4E3B]">
                    <Sparkles className="mr-1 size-3" />
                    Resumed after {continuation.lastCompleted.book}{" "}
                    {continuation.lastCompleted.chapter}
                  </Badge>
                ) : null}
              </div>

              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="font-heading text-lg font-semibold text-foreground">
                  Chapters completed: {continuation.completedCount} /{" "}
                  {continuation.totalChapters.toLocaleString()}
                </p>
                <span className="text-xs font-semibold text-primary">
                  {continuation.progressPercent}% read
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  Current position:{" "}
                  <strong className="text-foreground">
                    {bookMeta.name} {chapter}
                  </strong>
                </span>
                <span>
                  Last completed:{" "}
                  <strong className="text-foreground">
                    {continuation.lastCompleted
                      ? `${continuation.lastCompleted.book} ${continuation.lastCompleted.chapter}`
                      : "None yet"}
                  </strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {continuation.resumeLocation && !isViewingResumeChapter ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() =>
                    navigateTo(
                      continuation.resumeLocation!.book,
                      continuation.resumeLocation!.chapter,
                    )
                  }
                  className="rounded-2xl bg-primary text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90"
                >
                  <BookOpen className="mr-1.5 size-3.5" />
                  Continue Reading ({continuation.resumeLocation.book}{" "}
                  {continuation.resumeLocation.chapter})
                </Button>
              ) : null}

              {continuation.isBibleCompleted ? (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => navigateTo("Genesis", 1)}
                    className="rounded-2xl bg-white/90 text-xs font-semibold text-[#1D4E3B]"
                  >
                    <RotateCcw className="mr-1.5 size-3.5" />
                    Read Again from Genesis 1
                  </Button>
                  {!continuation.hasCompletedAllChapters &&
                  continuation.firstUnreadOverall ? (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        navigateTo(
                          continuation.firstUnreadOverall!.book,
                          continuation.firstUnreadOverall!.chapter,
                        )
                      }
                      className="rounded-2xl bg-primary text-xs font-semibold text-primary-foreground"
                    >
                      Continue Unread ({continuation.firstUnreadOverall.book}{" "}
                      {continuation.firstUnreadOverall.chapter})
                    </Button>
                  ) : null}
                </>
              ) : null}
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-white/80 dark:bg-muted">
            <div
              className="h-full rounded-full bg-[#2F6E56] transition-all duration-300"
              style={{
                width: `${Math.min(100, Math.max(continuation.completedCount > 0 ? 1 : 0, continuation.progressPercent))}%`,
              }}
            />
          </div>

          {continuation.isBibleCompleted ? (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl border border-[#9FD9C0] bg-white/85 p-3 text-xs text-[#1D4E3B] dark:bg-card"
            >
              <Trophy className="mt-0.5 size-4 shrink-0" />
              <div>
                <p className="font-semibold">
                  {continuation.hasCompletedAllChapters
                    ? "Congratulations! You completed all 1,189 chapters of the Bible!"
                    : "Congratulations! You completed Revelation 22, the final chapter of the Bible!"}
                </p>
                <p className="mt-0.5 opacity-85">
                  You can revisit any chapter across all 66 books anytime or
                  start reading again from Genesis 1 without losing your
                  completed record.
                </p>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Scheduled Reading Plan Banner when opened from a plan */}
      {activePlanReading ? (
        <Card className="rounded-3xl border border-primary/30 bg-pastel-mint/55 shadow-[var(--shadow-card)]">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="rounded-full bg-white/85 text-[#1D4E3B]">
                  Reading Plan Assignment
                </Badge>
                <span className="text-sm font-semibold text-foreground">
                  {activePlanReading.book} {activePlanReading.chapters}
                  {activePlanReading.verseRange
                    ? `:${activePlanReading.verseRange}`
                    : ""}
                </span>
                {activePlanReading.dayNumber ? (
                  <Badge variant="outline" className="rounded-full text-[11px]">
                    Day {activePlanReading.dayNumber}
                  </Badge>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                Scheduled for {activePlanReading.date}
                {activePlanReading.verseRange
                  ? ` · Highlighting verses ${activePlanReading.verseRange}`
                  : ""}
              </p>
            </div>

            <Button
              type="button"
              onClick={() => void handleTogglePlanReadingComplete()}
              className={cn(
                "rounded-2xl text-xs font-semibold",
                activePlanReading.completed !== false
                  ? "bg-white text-[#1D4E3B] hover:bg-white/90"
                  : "bg-[#1D4E3B] text-white hover:bg-[#1D4E3B]/90",
              )}
            >
              <Check className="mr-1.5 size-4" />
              {activePlanReading.completed !== false
                ? "Completed (Reopen)"
                : "Mark Reading Complete"}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {statusToast ? (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-pastel-mint/70 px-4 py-2 text-xs font-medium text-[#1D4E3B]">
          <span>{statusToast}</span>
          <button
            type="button"
            onClick={() => setStatusToast(null)}
            className="underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Top Reader Controls: Translation, Reference Jump, Typography, Light/Dark */}
      <Card className="rounded-3xl border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card">
        <CardContent className="space-y-3 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            {/* Translation Selector + License Status */}
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="reader-translation" className="sr-only">
                Bible Translation
              </label>
              <select
                id="reader-translation"
                aria-label="Bible Translation"
                value={translationCode}
                onChange={(e) =>
                  updateReaderPrefs({ translationCode: e.target.value })
                }
                className="h-9 rounded-xl border border-input bg-pastel-lavender/45 px-3 text-xs font-semibold text-[#3B3054]"
              >
                {TRANSLATION_CATALOG.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.shortName} — {t.name}
                  </option>
                ))}
              </select>

              <Badge
                className={cn(
                  "rounded-full text-[11px]",
                  translationStatus.isAvailable
                    ? "bg-pastel-mint text-[#1D4E3B]"
                    : "bg-pastel-peach text-[#6B3B1E]",
                )}
              >
                {translationStatus.isAvailable
                  ? `Offline Ready (${translationStatus.importedChaptersCount} ch.)`
                  : translationStatus.metadata.code === "WEB"
                    ? "Offline Install Needed"
                    : "Authorized Access Needed"}
              </Badge>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setLicensedDialogOpen(true)}
                className="rounded-xl text-xs"
              >
                <KeyRound className="mr-1.5 size-3.5" />
                {translationStatus.metadata.shortName} Offline &amp; Import
              </Button>
            </div>

            {/* Typography & Reader Theme Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Reader font size"
                value={prefs.fontSize}
                onChange={(e) =>
                  updateReaderPrefs({
                    fontSize: e.target.value as ReaderFontSize,
                  })
                }
                className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-background"
              >
                <option value="sm">Font: Small</option>
                <option value="md">Font: Medium</option>
                <option value="lg">Font: Large</option>
                <option value="xl">Font: Extra Large</option>
              </select>

              <select
                aria-label="Reader line spacing"
                value={prefs.lineSpacing}
                onChange={(e) =>
                  updateReaderPrefs({
                    lineSpacing: e.target.value as ReaderLineSpacing,
                  })
                }
                className="h-9 rounded-xl border border-input bg-white/90 px-2.5 text-xs dark:bg-background"
              >
                <option value="compact">Spacing: Compact</option>
                <option value="comfortable">Spacing: Comfortable</option>
                <option value="relaxed">Spacing: Relaxed</option>
              </select>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  updateReaderPrefs({
                    themeMode: isDarkReader ? "light" : "dark",
                  })
                }
                aria-label={
                  isDarkReader
                    ? "Switch reader to light mode"
                    : "Switch reader to dark mode"
                }
                className="rounded-xl text-xs"
              >
                {isDarkReader ? (
                  <>
                    <Sun className="mr-1.5 size-3.5" />
                    Light Mode
                  </>
                ) : (
                  <>
                    <Moon className="mr-1.5 size-3.5" />
                    Dark Mode
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Search Reference + Search Loaded Text */}
          <div className="grid gap-2.5 md:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleReferenceJump(referenceInput);
              }}
              className="flex items-center gap-2"
            >
              <Input
                value={referenceInput}
                onChange={(e) => setReferenceInput(e.target.value)}
                placeholder="Jump to reference (e.g., John 3:16 or Psalms 23)"
                aria-label="Search Bible reference"
                className="h-9 rounded-xl bg-white/90 text-xs dark:bg-background"
              />
              <Button type="submit" size="sm" variant="outline" className="rounded-xl text-xs">
                Go
              </Button>
            </form>

            <div className="relative flex items-center gap-2">
              <Search className="pointer-events-none absolute left-3 size-3.5 text-muted-foreground" />
              <Input
                value={textSearchQuery}
                onChange={(e) => setTextSearchQuery(e.target.value)}
                placeholder={
                  translationStatus.isAvailable
                    ? `Search within loaded ${translationStatus.metadata.shortName} text...`
                    : `Load ${translationStatus.metadata.shortName} content to search verses...`
                }
                aria-label="Search available Bible text"
                className="h-9 rounded-xl bg-white/90 pl-8 text-xs dark:bg-background"
              />
            </div>
          </div>

          {/* Text search hits if active */}
          {textSearchQuery.trim().length >= 2 ? (
            <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-2xl border border-border/60 bg-pastel-cream/60 p-3 dark:bg-background/70">
              <p className="text-[11px] font-semibold text-muted-foreground">
                {textSearchHits.length > 0
                  ? `${textSearchHits.length} matching verse(s) in ${translationCode}`
                  : translationStatus.isAvailable
                    ? `No verses matched "${textSearchQuery}" in loaded ${translationCode} chapters.`
                    : `No authorized ${translationCode} chapters are loaded yet for full-text search.`}
              </p>
              {textSearchHits.map((hit) => (
                <button
                  key={hit.reference}
                  type="button"
                  onClick={() => {
                    navigateTo(hit.book, hit.chapter, hit.verse);
                    setTextSearchQuery("");
                  }}
                  className="block w-full rounded-xl bg-white/85 p-2 text-left text-xs transition-colors hover:bg-pastel-lavender/45 dark:bg-card"
                >
                  <span className="font-semibold text-foreground">
                    {hit.reference}:{" "}
                  </span>
                  <span className="text-muted-foreground">{hit.text}</span>
                </button>
              ))}
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Main Reader Grid: Left OT/NT Book & Chapter Selector + Right Reading Canvas */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left Navigation Panel: OT (39) & NT (27) + Chapters */}
        <Card className="rounded-3xl border-border/70 bg-white/90 shadow-[var(--shadow-card)] dark:bg-card lg:col-span-4">
          <CardContent className="space-y-4 p-4">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-pastel-cream/80 p-1 dark:bg-background/60">
              <button
                type="button"
                onClick={() =>
                  setManualTestamentTab({
                    book: bookMeta.name,
                    testament: "old",
                  })
                }
                className={cn(
                  "rounded-xl py-1.5 text-xs font-semibold transition-all",
                  testamentTab === "old"
                    ? "bg-white text-foreground shadow-xs dark:bg-card"
                    : "text-muted-foreground",
                )}
              >
                Old Testament (39)
              </button>
              <button
                type="button"
                onClick={() =>
                  setManualTestamentTab({
                    book: bookMeta.name,
                    testament: "new",
                  })
                }
                className={cn(
                  "rounded-xl py-1.5 text-xs font-semibold transition-all",
                  testamentTab === "new"
                    ? "bg-white text-foreground shadow-xs dark:bg-card"
                    : "text-muted-foreground",
                )}
              >
                New Testament (27)
              </button>
            </div>

            <div className="max-h-56 overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-1.5">
                {(testamentTab === "old"
                  ? oldTestamentBooks
                  : newTestamentBooks
                ).map((b) => {
                  const active = b.name === bookMeta.name;
                  return (
                    <button
                      key={b.name}
                      type="button"
                      onClick={() => navigateTo(b.name, 1)}
                      className={cn(
                        "truncate rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-pastel-lavender text-[#3B3054]"
                          : "border-border/60 bg-white/80 text-foreground hover:bg-pastel-cream/70 dark:bg-background/60",
                      )}
                    >
                      {b.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chapter Grid */}
            <div className="space-y-2 border-t border-border/60 pt-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-foreground">
                  {bookMeta.name} Chapters ({bookMeta.chapters})
                </p>
                <div className="flex items-center gap-1">
                  <Input
                    type="number"
                    min={1}
                    value={verseJumpInput}
                    onChange={(e) => setVerseJumpInput(e.target.value)}
                    placeholder="v."
                    aria-label="Go to verse number"
                    className="h-7 w-14 rounded-lg bg-white/90 px-2 text-[11px] dark:bg-background"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleVerseJump(verseJumpInput)}
                    className="h-7 rounded-lg px-2 text-[11px]"
                  >
                    Verse
                  </Button>
                </div>
              </div>

              <div className="grid max-h-40 grid-cols-6 gap-1 overflow-y-auto pr-1 sm:grid-cols-7">
                {Array.from({ length: bookMeta.chapters }, (_, i) => i + 1).map(
                  (ch) => {
                    const isChapterDone = continuation.completedKeys.has(
                      getChapterKey(bookMeta.name, ch),
                    );
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => navigateTo(bookMeta.name, ch)}
                        title={
                          isChapterDone
                            ? `${bookMeta.name} ${ch} (Completed)`
                            : `${bookMeta.name} ${ch}`
                        }
                        className={cn(
                          "relative h-8 rounded-lg border text-xs font-medium transition-colors",
                          ch === chapter
                            ? "border-primary bg-pastel-mint font-semibold text-[#1D4E3B]"
                            : isChapterDone
                              ? "border-[#9FD9C0] bg-pastel-mint/45 font-semibold text-[#1D4E3B] hover:bg-pastel-mint/65"
                              : "border-border/60 bg-white/80 text-muted-foreground hover:text-foreground dark:bg-background/60",
                        )}
                      >
                        {ch}
                        {isChapterDone && ch !== chapter ? (
                          <span
                            aria-hidden="true"
                            className="absolute top-0.5 right-0.5 size-1.5 rounded-full bg-[#1D4E3B]"
                          />
                        ) : null}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            {/* Bookmarks quick jump */}
            {allBookmarks.length > 0 ? (
              <div className="space-y-1.5 border-t border-border/60 pt-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <Bookmark className="size-3.5 text-[#9A3A50]" />
                  Bookmarks ({allBookmarks.length})
                </p>
                <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                  {allBookmarks.map((bm) => (
                    <button
                      key={bm.id}
                      type="button"
                      onClick={() => navigateTo(bm.book, bm.chapter, bm.verse)}
                      className="rounded-full bg-pastel-pink/65 px-2.5 py-0.5 text-[11px] font-medium text-[#6B2532] hover:opacity-90"
                    >
                      {bm.reference}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>

        {/* Right Chapter Canvas */}
        <Card
          className={cn(
            "rounded-3xl border shadow-[var(--shadow-card)] lg:col-span-8 transition-colors",
            isDarkReader
              ? "border-[#38364A] bg-[#1F1E28] text-[#F2EFFA]"
              : "border-border/70 bg-[#FFFDF8] text-foreground",
          )}
        >
          <CardContent className="space-y-4 p-5 sm:p-6">
            {/* Chapter header + Prev / Next + Progress */}
            <div className="space-y-3 border-b border-border/40 pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                      {translationCode}
                    </Badge>
                    <span className="text-xs opacity-75">
                      {bookMeta.testament === "old"
                        ? "Old Testament"
                        : "New Testament"}
                    </span>
                    {isCurrentChapterCompleted ? (
                      <Badge className="rounded-full bg-pastel-mint text-[#1D4E3B]">
                        <CheckCircle2 className="mr-1 size-3" />
                        Chapter Completed
                      </Badge>
                    ) : null}
                  </div>
                  <h2 className="mt-1 font-heading text-2xl font-semibold sm:text-3xl">
                    {bookMeta.name} {chapter}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {isCurrentChapterCompleted ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={markingChapter}
                      onClick={() => void handleUnmarkCurrentChapter()}
                      className="rounded-xl border-[#9FD9C0] bg-pastel-mint/65 text-xs font-semibold text-[#1D4E3B]"
                    >
                      <Check className="mr-1 size-3.5" />
                      Completed (Undo)
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      disabled={markingChapter}
                      onClick={() => void handleMarkCurrentChapterCompleted()}
                      className="rounded-xl bg-[#1D4E3B] text-xs font-semibold text-white hover:bg-[#1D4E3B]/90"
                    >
                      <Check className="mr-1 size-3.5" />
                      Mark Chapter as Completed
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!prevTarget}
                    onClick={() =>
                      prevTarget &&
                      navigateTo(prevTarget.book, prevTarget.chapter)
                    }
                    aria-label="Previous chapter"
                    className="rounded-xl text-xs text-foreground"
                  >
                    <ChevronLeft className="mr-1 size-4" />
                    Prev
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={!nextTarget}
                    onClick={() =>
                      nextTarget &&
                      navigateTo(nextTarget.book, nextTarget.chapter)
                    }
                    aria-label="Next chapter"
                    className="rounded-xl text-xs text-foreground"
                  >
                    Next
                    <ChevronRight className="ml-1 size-4" />
                  </Button>
                </div>
              </div>

              {/* Reading Progress Indicator */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] opacity-80">
                  <span>
                    Scripture Progress: Chapter{" "}
                    {canonProgress.currentChapterIndex} of{" "}
                    {canonProgress.totalChapters}
                  </span>
                  <span>{canonProgress.percent}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                  <div
                    className="h-full rounded-full bg-pastel-mint transition-all"
                    style={{ width: `${canonProgress.percent}%` }}
                  />
                </div>
              </div>

              {/* Integrated Bible Study Focus Timer (does not duplicate reading plan history) */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-pastel-cream/65 px-3 py-2 text-xs text-foreground dark:bg-background/50">
                {activeFocusSession ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Timer className="size-3.5 text-[#5C3A21]" />
                      <span className="font-mono font-bold tabular-nums">
                        {formatSecondsToHhMmSs(activeElapsedSeconds)}
                      </span>
                      <span className="truncate font-medium">
                        {activeFocusSession.title || activeFocusSession.subject}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {resolveSessionStatus(activeFocusSession) === "running" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void sessionsRepository.pauseFocusSession(
                              activeFocusSession.id,
                              new Date().toISOString(),
                              activeProfileId,
                            )
                          }
                          className="h-7 rounded-full px-2.5 text-[11px]"
                        >
                          <Pause className="mr-1 size-3" />
                          Pause
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            void sessionsRepository.resumeFocusSession(
                              activeFocusSession.id,
                              new Date().toISOString(),
                              activeProfileId,
                            )
                          }
                          className="h-7 rounded-full px-2.5 text-[11px]"
                        >
                          <Play className="mr-1 size-3" />
                          Resume
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          void sessionsRepository.stopAndSaveFocusSession(
                            activeFocusSession.id,
                            new Date().toISOString(),
                            activeProfileId,
                          )
                        }
                        className="h-7 rounded-full bg-[#393746] px-2.5 text-[11px] text-white dark:bg-primary dark:text-primary-foreground"
                      >
                        <Square className="mr-1 size-3" />
                        Stop &amp; Save
                      </Button>
                      <Link
                        href="/focus-timer"
                        className="text-[11px] font-medium underline underline-offset-2"
                      >
                        Timer Page
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <Timer className="size-3.5" />
                      Track time studying {bookMeta.name} {chapter} without
                      double-counting reading logs
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void handleStartBibleStudyTimer()}
                      className="h-7 rounded-full bg-pastel-peach px-3 text-[11px] font-semibold text-[#5C3A21] hover:bg-pastel-peach/90"
                    >
                      <Play className="mr-1 size-3" />
                      Start Bible Study Timer
                    </Button>
                  </>
                )}
              </div>
              {bibleTimerError ? (
                <p className="text-[11px] font-medium text-destructive">
                  {bibleTimerError}
                </p>
              ) : null}
            </div>

            {/* Verse interaction toolbar when a verse is selected */}
            {selectedVerse != null ? (
              <div
                aria-label={`Actions for ${bookMeta.name} ${chapter}:${selectedVerse}`}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs",
                  isDarkReader
                    ? "border-[#45425A] bg-[#292736]"
                    : "border-border bg-pastel-cream/85",
                )}
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-semibold">
                    {bookMeta.name} {chapter}:{selectedVerse}
                  </span>
                  {HIGHLIGHT_SWATCHES.map((sw) => (
                    <button
                      key={sw.key}
                      type="button"
                      onClick={() =>
                        void handleSetHighlight(selectedVerse, sw.key)
                      }
                      aria-label={`Highlight ${sw.label}`}
                      title={`Highlight ${sw.label}`}
                      className={cn(
                        "size-5 rounded-full border border-black/15 transition-transform hover:scale-110",
                        sw.swatchClass,
                      )}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      void handleSetHighlight(selectedVerse, "none")
                    }
                    className="ml-1 rounded-lg border border-border/70 px-2 py-0.5 text-[11px] hover:opacity-80"
                  >
                    Clear
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void handleToggleBookmark(selectedVerse)}
                    className="h-7 rounded-xl px-2.5 text-[11px] text-foreground"
                  >
                    <Bookmark className="mr-1 size-3" />
                    Bookmark
                  </Button>
                  {selectedVerseText ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        void handleSaveToSavedVerses(
                          selectedVerse,
                          selectedVerseText,
                        )
                      }
                      className="h-7 rounded-xl px-2.5 text-[11px] text-foreground"
                    >
                      <Heart className="mr-1 size-3" />
                      Save Verse
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNoteVerseNumber(selectedVerse);
                      setNoteDialogOpen(true);
                    }}
                    className="h-7 rounded-xl px-2.5 text-[11px] text-foreground"
                  >
                    <NotebookPen className="mr-1 size-3" />
                    Add Note
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      void handleShareReference(
                        selectedVerse,
                        selectedVerseText,
                      )
                    }
                    className="h-7 rounded-xl px-2.5 text-[11px] text-foreground"
                  >
                    <Share2 className="mr-1 size-3" />
                    Share
                  </Button>
                </div>
              </div>
            ) : null}

            {/* Scrollable Scripture Canvas or Authorized Access Notice */}
            {chapterResult.status === "available" ? (
              <div className="max-h-[540px] space-y-2 overflow-y-auto pr-2">
                {chapterResult.verses.map((v) => {
                  const annotation = annotationsByVerse.get(v.verse);
                  const swatch = HIGHLIGHT_SWATCHES.find(
                    (s) => s.key === annotation?.highlightColor,
                  );
                  const inPlanRange = highlightedRangeSet.has(v.verse);
                  const isFocused =
                    focusedVerse === v.verse || selectedVerse === v.verse;

                  return (
                    <div
                      key={v.verse}
                      onClick={() => setSelectedVerse(v.verse)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedVerse(v.verse);
                        }
                      }}
                      className={cn(
                        "cursor-pointer rounded-2xl px-3 py-2 transition-colors",
                        FONT_SIZE_CLASS[prefs.fontSize],
                        LINE_SPACING_CLASS[prefs.lineSpacing],
                        swatch
                          ? isDarkReader
                            ? swatch.rowDarkClass
                            : swatch.rowLightClass
                          : inPlanRange
                            ? isDarkReader
                              ? "bg-[#2C453C]/50"
                              : "bg-pastel-mint/45"
                            : "hover:bg-black/5 dark:hover:bg-white/5",
                        isFocused && "ring-2 ring-primary/50",
                      )}
                    >
                      <sup className="mr-2 font-mono text-xs font-semibold opacity-65">
                        {v.verse}
                      </sup>
                      <span>{v.text}</span>
                      {annotation?.bookmarked ? (
                        <Bookmark className="ml-2 inline-block size-3.5 fill-current text-[#9A3A50]" />
                      ) : null}
                    </div>
                  );
                })}
                <p className="pt-3 text-[11px] opacity-65">
                  Source: {chapterResult.sourceLabel} ·{" "}
                  {chapterResult.offlineCached
                    ? "Cached locally for offline reading"
                    : "Authorized online view (offline storage disabled by license)"}
                </p>

                {/* Bottom-of-chapter completion bar */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/50 bg-pastel-cream/70 p-3 text-xs text-foreground dark:bg-background/50">
                  {isCurrentChapterCompleted ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#1D4E3B]">
                        <CheckCircle2 className="size-4" />
                        You have completed {bookMeta.name} {chapter}.
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {nextTarget ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              navigateTo(nextTarget.book, nextTarget.chapter)
                            }
                            className="rounded-xl bg-primary text-xs font-semibold text-primary-foreground"
                          >
                            Continue to {nextTarget.book} {nextTarget.chapter}
                            <ChevronRight className="ml-1 size-3.5" />
                          </Button>
                        ) : (
                          <Badge className="rounded-full bg-pastel-mint text-[#1D4E3B]">
                            Final Chapter Completed
                          </Badge>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-muted-foreground">
                        Finished reading {bookMeta.name} {chapter}?
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        disabled={markingChapter}
                        onClick={() => void handleMarkCurrentChapterCompleted()}
                        className="rounded-xl bg-[#1D4E3B] text-xs font-semibold text-white hover:bg-[#1D4E3B]/90"
                      >
                        <Check className="mr-1.5 size-3.5" />
                        Mark Chapter as Completed
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div
                className={cn(
                  "space-y-4 rounded-3xl border border-dashed p-6 text-center",
                  isDarkReader
                    ? "border-[#4A4660] bg-[#282634]"
                    : "border-border bg-pastel-cream/65",
                )}
              >
                <span className="mx-auto inline-flex size-12 items-center justify-center rounded-2xl bg-pastel-peach text-[#6B3B1E]">
                  {translationCode === "WEB" ? (
                    <BookOpen className="size-6" />
                  ) : (
                    <ShieldAlert className="size-6" />
                  )}
                </span>
                <div className="mx-auto max-w-lg space-y-2">
                  <h3 className="font-heading text-xl font-semibold">
                    {translationCode === "WEB"
                      ? `${bookMeta.name} ${chapter} (WEB) — Install Complete Offline Bible`
                      : `${bookMeta.name} ${chapter} (${translationCode}) — Authorized Content Required`}
                  </h3>
                  <p className="text-xs leading-relaxed opacity-85">
                    {chapterResult.message || translationStatus.statusMessage}
                  </p>
                  {translationCode === "WEB" ? (
                    <p className="text-[11px] opacity-75">
                      Official Public Domain source: eBible.org (engwebp · 66
                      books · 1,189 chapters). Once installed, reading,
                      full-text search, bookmarks, and highlights work
                      completely offline.
                    </p>
                  ) : (
                    <p className="text-[11px] opacity-75">
                      You can still navigate all 66 books &amp; 1,189 chapters,
                      log reading-plan completions, add study notes, and manage
                      bookmarks for {bookMeta.name} {chapter}.
                    </p>
                  )}
                </div>

                {webInstallError ? (
                  <p className="mx-auto max-w-md rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
                    {webInstallError}
                  </p>
                ) : null}

                {webInstalling || webInstallProgress ? (
                  <div className="mx-auto max-w-md space-y-1.5 rounded-2xl bg-pastel-mint/70 p-3 text-left text-xs text-[#1D4E3B]">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        {webInstalling ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <Check className="size-3.5" />
                        )}
                        {webInstallProgress
                          ? `Installing WEB: ${webInstallProgress.percent}% (${webInstallProgress.currentBook ?? ""})`
                          : "Loading official eBible.org archive..."}
                      </span>
                      <span>
                        {webInstallProgress
                          ? `${webInstallProgress.processed}/${webInstallProgress.total}`
                          : ""}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-white/85">
                      <div
                        className="h-full rounded-full bg-[#1D4E3B] transition-all"
                        style={{
                          width: `${webInstallProgress?.percent ?? 15}%`,
                        }}
                      />
                    </div>
                    {webInstallProgress ? (
                      <div className="grid grid-cols-2 gap-1 text-[11px] sm:grid-cols-3">
                        <span>Total: {webInstallProgress.total}</span>
                        <span>
                          Completed: {webInstallProgress.completedCount}
                        </span>
                        <span>
                          Remaining:{" "}
                          {Math.max(
                            0,
                            webInstallProgress.total -
                              webInstallProgress.completedCount,
                          )}
                        </span>
                        <span>
                          Book: {webInstallProgress.currentBook ?? "Starting"}
                        </span>
                        <span>
                          Skipped: {webInstallProgress.skippedDuplicates}
                        </span>
                        <span>Errors: {webInstallProgress.failedCount}</span>
                      </div>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-center gap-2">
                  {translationCode === "WEB" ? (
                    <Button
                      type="button"
                      disabled={webInstalling}
                      onClick={() => void handleQuickInstallWeb()}
                      className="rounded-2xl bg-pastel-mint text-[#1D4E3B] hover:bg-pastel-mint/90"
                    >
                      {webInstalling ? (
                        <Loader2 className="mr-1.5 size-4 animate-spin" />
                      ) : (
                        <Download className="mr-1.5 size-4" />
                      )}
                      {translationStatus.importedChaptersCount > 0
                        ? "Retry / Complete WEB Offline Install"
                        : "Install Complete WEB Offline (1,189 Chapters)"}
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant={translationCode === "WEB" ? "outline" : "default"}
                    onClick={() => setLicensedDialogOpen(true)}
                    className={cn(
                      "rounded-2xl",
                      translationCode === "WEB"
                        ? "text-foreground"
                        : "bg-pastel-lavender text-[#3B3054]",
                    )}
                  >
                    <KeyRound className="mr-1.5 size-4" />
                    {translationCode === "WEB"
                      ? "Import USFM / JSON File"
                      : "Configure NIV Access / Import File"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setNoteVerseNumber(null);
                      setNoteDialogOpen(true);
                    }}
                    className="rounded-2xl text-foreground"
                  >
                    <NotebookPen className="mr-1.5 size-4" />
                    Write Note on {bookMeta.name} {chapter}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleShareReference()}
                    className="rounded-2xl text-foreground"
                  >
                    <Share2 className="mr-1.5 size-4" />
                    Share Reference
                  </Button>
                </div>
              </div>
            )}

            {/* Chapter Linked Bible Notes footer */}
            <div className="space-y-2 border-t border-border/40 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold">
                  <BookMarked className="size-3.5" />
                  Bible Notes for {bookMeta.name} ({chapterNotes.length})
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setNoteVerseNumber(selectedVerse);
                      setNoteDialogOpen(true);
                    }}
                    className="text-xs font-medium underline underline-offset-2"
                  >
                    + Add Note
                  </button>
                  <Link
                    href="/bible-notes"
                    className="text-xs opacity-80 underline underline-offset-2"
                  >
                    All Bible Notes
                  </Link>
                </div>
              </div>

              {chapterNotes.length === 0 ? (
                <p className="text-xs opacity-70">
                  No notes linked to {bookMeta.name} {chapter} yet.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {chapterNotes.slice(0, 4).map((note) => (
                    <Link
                      key={note.id}
                      href="/bible-notes"
                      className="rounded-2xl border border-border/60 bg-white/80 p-3 text-xs text-foreground transition-colors hover:bg-pastel-blue/35 dark:bg-card"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold truncate">
                          {note.title}
                        </span>
                        <Badge className="rounded-full bg-pastel-blue text-[10px] text-[#1F3A5F]">
                          {note.passage}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-muted-foreground">
                        {note.content}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {licensedDialogOpen ? (
        <LicensedContentDialog
          open={licensedDialogOpen}
          translationStatus={translationStatus}
          onClose={() => setLicensedDialogOpen(false)}
        />
      ) : null}

      {noteDialogOpen ? (
        <BibleNoteDialog
          key={`reader-note-${bookMeta.name}-${chapter}-${noteVerseNumber ?? "ch"}`}
          open={noteDialogOpen}
          defaultDate={getBibleLocalDateIso()}
          savedVerses={savedVersesData}
          defaultBook={bookMeta.name}
          defaultChapter={chapter}
          defaultStartVerse={noteVerseNumber}
          onClose={() => setNoteDialogOpen(false)}
        />
      ) : null}
    </div>
  );
}
