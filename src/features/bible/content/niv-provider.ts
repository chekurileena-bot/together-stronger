import { getDatabase, type TogetherStrongerDb } from "../../../lib/database/db.ts";
import type {
  BibleChapterRecord,
  BibleTranslationRecord,
  ProfileId,
} from "../../../lib/database/schema.ts";
import { BIBLE_BOOKS } from "../bible-books.ts";
import { TOTAL_BIBLE_CHAPTERS } from "../reader-logic.ts";
import { getTranslationMetadata } from "./translations.ts";
import type {
  AuthorizedBibleAdapter,
  BibleChapterResult,
  BibleTextSearchHit,
  LicensedBibleImportPayload,
  LicensedImportProgress,
  LicensedImportValidationResult,
  TranslationAvailabilityStatus,
} from "./types.ts";

const runtimeAdapters = new Map<string, AuthorizedBibleAdapter>();

/**
 * Registers a legally authorized runtime content adapter (e.g. an official licensed
 * Biblica / API.Bible proxy or authenticated licensee provider) without hardcoding
 * credentials or unauthorized sources in client bundles.
 */
export function registerAuthorizedBibleAdapter(
  adapter: AuthorizedBibleAdapter,
): void {
  runtimeAdapters.set(adapter.id, adapter);
}

export function unregisterAuthorizedBibleAdapter(adapterId: string): void {
  runtimeAdapters.delete(adapterId);
}

export function listRegisteredBibleAdapters(): AuthorizedBibleAdapter[] {
  return Array.from(runtimeAdapters.values());
}

function findMatchingAdapter(
  translationCode: string,
): AuthorizedBibleAdapter | undefined {
  const upper = translationCode.toUpperCase();
  for (const adapter of runtimeAdapters.values()) {
    if (
      adapter.supportedTranslations.some((c) => c.toUpperCase() === upper)
    ) {
      return adapter;
    }
  }
  return undefined;
}

const BOOK_BY_LOWER = new Map(
  BIBLE_BOOKS.map((meta, idx) => [
    meta.name.toLowerCase(),
    { ...meta, order: idx + 1 },
  ]),
);

export interface ValidateImportOptions {
  requireCompleteCanon?: boolean;
  rejectDuplicateChapters?: boolean;
}

export function validateBibleImportPayload(
  rawInput: unknown,
  options: ValidateImportOptions = {},
): LicensedImportValidationResult {
  if (!rawInput || typeof rawInput !== "object") {
    return {
      valid: false,
      error: "Import file must be a valid JSON object.",
    };
  }

  const candidate = rawInput as Partial<LicensedBibleImportPayload>;

  if (candidate.schemaVersion !== 1) {
    return {
      valid: false,
      error: `Unsupported Bible schemaVersion (${String(candidate.schemaVersion)}). Expected 1.`,
    };
  }

  if (
    typeof candidate.translationCode !== "string" ||
    !candidate.translationCode.trim()
  ) {
    return {
      valid: false,
      error: "Translation code is required (for example, WEB or NIV).",
    };
  }

  const code = candidate.translationCode.trim().toUpperCase();
  if (!candidate.license || typeof candidate.license !== "object") {
    return {
      valid: false,
      error: "License metadata block is required.",
    };
  }

  if (candidate.license.authorized !== true) {
    return {
      valid: false,
      error:
        "Content import rejected: license.authorized must be true before loading Bible text.",
    };
  }

  if (candidate.license.offlinePermitted !== true) {
    return {
      valid: false,
      error:
        "Offline local storage is not permitted by this content license (license.offlinePermitted must be true).",
    };
  }

  if (
    typeof candidate.license.licenseHolder !== "string" ||
    !candidate.license.licenseHolder.trim() ||
    typeof candidate.license.licenseReference !== "string" ||
    !candidate.license.licenseReference.trim()
  ) {
    return {
      valid: false,
      error:
        "License holder and license reference are required for auditability.",
    };
  }

  if (!Array.isArray(candidate.chapters) || candidate.chapters.length === 0) {
    return {
      valid: false,
      error: "Bible import file contains no chapters to import.",
    };
  }

  const normalizedChapters: LicensedBibleImportPayload["chapters"] = [];
  const seenKeys = new Set<string>();
  const chaptersByBookOrder = new Map<number, Set<number>>();
  let lastBookOrder = 0;

  for (let i = 0; i < candidate.chapters.length; i += 1) {
    const ch = candidate.chapters[i];
    if (!ch || typeof ch !== "object") {
      return {
        valid: false,
        error: `Chapter entry at index ${i} is malformed.`,
      };
    }

    if (typeof ch.book !== "string" || !ch.book.trim()) {
      return {
        valid: false,
        error: `Chapter entry at index ${i} is missing a book name.`,
      };
    }

    const bookMeta = BOOK_BY_LOWER.get(ch.book.trim().toLowerCase());
    if (!bookMeta) {
      return {
        valid: false,
        error: `Unrecognized Bible book "${ch.book}" at index ${i}.`,
      };
    }

    if (options.requireCompleteCanon && bookMeta.order < lastBookOrder) {
      return {
        valid: false,
        error: `Invalid book order at ${bookMeta.name}: expected canonical Genesis-to-Revelation ordering.`,
      };
    }
    lastBookOrder = Math.max(lastBookOrder, bookMeta.order);

    if (
      typeof ch.chapter !== "number" ||
      !Number.isInteger(ch.chapter) ||
      ch.chapter < 1 ||
      ch.chapter > bookMeta.chapters
    ) {
      return {
        valid: false,
        error: `Invalid chapter number ${String(ch.chapter)} for ${bookMeta.name} (expected 1-${bookMeta.chapters}).`,
      };
    }

    const key = `${bookMeta.name}:${ch.chapter}`;
    if (options.rejectDuplicateChapters && seenKeys.has(key)) {
      return {
        valid: false,
        error: `Duplicate chapter detected in source: ${bookMeta.name} ${ch.chapter}.`,
      };
    }
    seenKeys.add(key);

    if (!Array.isArray(ch.verses) || ch.verses.length === 0) {
      return {
        valid: false,
        error: `${bookMeta.name} ${ch.chapter} has no verses.`,
      };
    }

    const normalizedVerses = [];
    let prevVerseNum = 0;
    for (const v of ch.verses) {
      if (
        !v ||
        typeof v !== "object" ||
        typeof v.verse !== "number" ||
        !Number.isInteger(v.verse) ||
        v.verse < 1 ||
        typeof v.text !== "string" ||
        !v.text.trim()
      ) {
        return {
          valid: false,
          error: `Malformed verse in ${bookMeta.name} ${ch.chapter}. Each verse requires a positive integer verse number and non-empty text.`,
        };
      }
      if (options.requireCompleteCanon && v.verse <= prevVerseNum) {
        return {
          valid: false,
          error: `Out-of-order or duplicate verse number ${v.verse} in ${bookMeta.name} ${ch.chapter}.`,
        };
      }
      prevVerseNum = v.verse;
      normalizedVerses.push({ verse: v.verse, text: v.text.trim() });
    }

    const chSet = chaptersByBookOrder.get(bookMeta.order) ?? new Set<number>();
    chSet.add(ch.chapter);
    chaptersByBookOrder.set(bookMeta.order, chSet);

    normalizedChapters.push({
      book: bookMeta.name,
      chapter: ch.chapter,
      verses: normalizedVerses,
    });
  }

  if (options.requireCompleteCanon) {
    for (let idx = 0; idx < BIBLE_BOOKS.length; idx += 1) {
      const expected = BIBLE_BOOKS[idx];
      const present = chaptersByBookOrder.get(idx + 1);
      if (!present) {
        return {
          valid: false,
          error: `Incomplete Bible source: missing book "${expected.name}".`,
        };
      }
      if (present.size !== expected.chapters) {
        return {
          valid: false,
          error: `Incomplete chapters in ${expected.name}: expected ${expected.chapters}, got ${present.size}.`,
        };
      }
      for (let c = 1; c <= expected.chapters; c += 1) {
        if (!present.has(c)) {
          return {
            valid: false,
            error: `Missing chapter ${expected.name} ${c} in complete Bible import.`,
          };
        }
      }
    }
  }

  return {
    valid: true,
    payload: {
      schemaVersion: 1,
      translationCode: code,
      translationName:
        typeof candidate.translationName === "string" &&
        candidate.translationName.trim()
          ? candidate.translationName.trim()
          : getTranslationMetadata(code).name,
      license: {
        authorized: true,
        offlinePermitted: true,
        licenseHolder: candidate.license.licenseHolder.trim(),
        licenseReference: candidate.license.licenseReference.trim(),
        notes:
          typeof candidate.license.notes === "string"
            ? candidate.license.notes.trim()
            : undefined,
      },
      chapters: normalizedChapters,
    },
  };
}

export function validateLicensedBibleImport(
  rawInput: unknown,
  options: ValidateImportOptions = {},
): LicensedImportValidationResult {
  return validateBibleImportPayload(rawInput, options);
}

export interface BibleImportOptions {
  profileId?: ProfileId;
  replaceExisting?: boolean;
  requireCompleteCanon?: boolean;
  batchSize?: number;
  abortSignal?: AbortSignal;
  db?: TogetherStrongerDb;
}

/**
 * Generalized batch importer for both Public Domain (WEB) and Licensed (NIV) Bible content.
 * Preserves existing annotations, prevents cross-translation overwrites, supports safe retry
 * after interruption, and marks isAvailable=true only after required content passes validation.
 */
export async function importBibleContent(
  rawInput: unknown,
  options: BibleImportOptions = {},
  onProgress?: (progress: LicensedImportProgress) => void,
): Promise<LicensedImportProgress> {
  const validation = validateBibleImportPayload(rawInput, {
    requireCompleteCanon: options.requireCompleteCanon,
  });
  if (!validation.valid || !validation.payload) {
    throw new Error(validation.error ?? "Invalid Bible import payload.");
  }

  const payload = validation.payload;
  const db = options.db ?? getDatabase();
  const profileId = options.profileId ?? "female";
  const now = new Date().toISOString();
  const total = payload.chapters.length;
  const meta = getTranslationMetadata(payload.translationCode);
  const isPublicDomain = payload.translationCode === "WEB" || !meta.requiresAuthorization;
  const requireComplete =
    options.requireCompleteCanon ?? payload.translationCode === "WEB";

  let processed = 0;
  let importedCount = 0;
  let skippedDuplicates = 0;
  let failedCount = 0;

  const existingIds = new Set(
    (
      await db.bibleChapters
        .where("translationCode")
        .equals(payload.translationCode)
        .toArray()
    ).map((c) => c.id),
  );

  const existingTranslation = await db.bibleTranslations.get(
    payload.translationCode,
  );

  // Mark unavailable until full validation & batch persistence completes
  await db.bibleTranslations.put({
    id: payload.translationCode,
    code: payload.translationCode,
    name: payload.translationName ?? meta.name,
    language: meta.language,
    copyrightHolder: payload.license.licenseHolder,
    licenseStatus: isPublicDomain ? "public_domain" : "licensed_offline",
    licenseReference: payload.license.licenseReference,
    licenseNotes: payload.license.notes,
    offlinePermitted: true,
    providerType: isPublicDomain ? "public_domain_archive" : "licensed_file",
    importedChaptersCount: existingIds.size,
    isAvailable: false,
    createdAt: existingTranslation?.createdAt ?? now,
    updatedAt: now,
    createdBy: existingTranslation?.createdBy ?? profileId,
    updatedBy: profileId,
    visibility: "shared",
    syncStatus: "local",
  });

  const batchSize = Math.max(10, options.batchSize ?? 60);
  const toWrite: BibleChapterRecord[] = [];
  const seenInPayload = new Set<string>();

  for (const ch of payload.chapters) {
    if (options.abortSignal?.aborted) {
      throw new Error(
        `Import interrupted at ${ch.book} ${ch.chapter}. Progress saved; retry to resume cleanly.`,
      );
    }

    const id = `${payload.translationCode}:${ch.book}:${ch.chapter}`;
    processed += 1;

    if (
      seenInPayload.has(id) ||
      (!options.replaceExisting && existingIds.has(id))
    ) {
      skippedDuplicates += 1;
    } else {
      seenInPayload.add(id);
      const bookMeta = BOOK_BY_LOWER.get(ch.book.toLowerCase());
      toWrite.push({
        id,
        translationCode: payload.translationCode,
        book: ch.book,
        bookOrder: bookMeta?.order ?? 1,
        testament: bookMeta?.testament ?? "old",
        chapter: ch.chapter,
        verses: ch.verses,
        sourceLabel: isPublicDomain
          ? `World English Bible (${payload.license.licenseHolder})`
          : `Licensed Import (${payload.license.licenseHolder})`,
        licenseReference: payload.license.licenseReference,
        createdAt: now,
        updatedAt: now,
        createdBy: profileId,
        updatedBy: profileId,
        visibility: "shared",
        syncStatus: "local",
      });
    }

    if (toWrite.length >= batchSize || processed === total) {
      const chunk = toWrite.splice(0, toWrite.length);
      if (chunk.length > 0) {
        try {
          await db.transaction(
            "rw",
            db.bibleChapters,
            db.bibleTranslations,
            async () => {
              await db.bibleChapters.bulkPut(chunk);
              const cachedNow = await db.bibleChapters
                .where("translationCode")
                .equals(payload.translationCode)
                .count();
              const tRow = await db.bibleTranslations.get(
                payload.translationCode,
              );
              if (tRow) {
                await db.bibleTranslations.put({
                  ...tRow,
                  importedChaptersCount: cachedNow,
                  updatedAt: new Date().toISOString(),
                });
              }
            },
          );
          importedCount += chunk.length;
        } catch (err) {
          failedCount += chunk.length;
          throw err;
        }
      }

      const completedCount = existingIds.size + importedCount;
      onProgress?.({
        processed,
        total,
        percent: Math.min(99, Math.round((processed / total) * 100)),
        importedCount,
        skippedDuplicates,
        completedCount,
        failedCount,
        currentBook: ch.book,
      });
    }
  }

  const finalChapterCount = await db.bibleChapters
    .where("translationCode")
    .equals(payload.translationCode)
    .count();

  const isComplete = requireComplete
    ? finalChapterCount === TOTAL_BIBLE_CHAPTERS
    : finalChapterCount > 0;

  if (requireComplete && !isComplete) {
    throw new Error(
      `Validation failed after import: expected ${TOTAL_BIBLE_CHAPTERS} chapters, found ${finalChapterCount}.`,
    );
  }

  const translationRecord: BibleTranslationRecord = {
    id: payload.translationCode,
    code: payload.translationCode,
    name: payload.translationName ?? meta.name,
    language: meta.language,
    copyrightHolder: payload.license.licenseHolder,
    licenseStatus: isPublicDomain ? "public_domain" : "licensed_offline",
    licenseReference: payload.license.licenseReference,
    licenseNotes: payload.license.notes,
    offlinePermitted: true,
    providerType: isPublicDomain ? "public_domain_archive" : "licensed_file",
    importedChaptersCount: finalChapterCount,
    isAvailable: isComplete,
    createdAt: existingTranslation?.createdAt ?? now,
    updatedAt: new Date().toISOString(),
    createdBy: existingTranslation?.createdBy ?? profileId,
    updatedBy: profileId,
    visibility: "shared",
    syncStatus: "local",
  };

  await db.bibleTranslations.put(translationRecord);

  const finalProgress: LicensedImportProgress = {
    processed,
    total,
    percent: 100,
    importedCount,
    skippedDuplicates,
    completedCount: finalChapterCount,
    failedCount,
    currentBook: payload.chapters[payload.chapters.length - 1]?.book,
  };
  onProgress?.(finalProgress);

  return finalProgress;
}

export async function importLicensedBibleContent(
  rawInput: unknown,
  options: BibleImportOptions = {},
  onProgress?: (progress: LicensedImportProgress) => void,
): Promise<LicensedImportProgress> {
  return importBibleContent(rawInput, options, onProgress);
}

/**
 * Fetches and imports the verified official WEB (engwebp) bundle served from public/bible/engwebp.json.
 */
export async function installOfficialWebBibleOffline(
  options: BibleImportOptions & { bundleUrl?: string } = {},
  onProgress?: (progress: LicensedImportProgress) => void,
): Promise<LicensedImportProgress> {
  const url = options.bundleUrl ?? "/bible/engwebp.json";
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(
      `Could not load official WEB archive (${response.status} ${response.statusText}).`,
    );
  }
  const parsed = (await response.json()) as unknown;
  return importBibleContent(
    parsed,
    {
      ...options,
      requireCompleteCanon: true,
    },
    onProgress,
  );
}

export async function getTranslationAvailabilityStatus(
  translationCode: string,
  db: TogetherStrongerDb = getDatabase(),
): Promise<TranslationAvailabilityStatus> {
  const code = translationCode.trim().toUpperCase();
  const metadata = getTranslationMetadata(code);
  const stored = await db.bibleTranslations.get(code);
  const importedCount = await db.bibleChapters
    .where("translationCode")
    .equals(code)
    .count();
  const adapter = findMatchingAdapter(code);

  const isPublicDomainWeb = code === "WEB" || !metadata.requiresAuthorization;

  if (isPublicDomainWeb) {
    if (
      stored &&
      stored.offlinePermitted &&
      stored.isAvailable &&
      importedCount === TOTAL_BIBLE_CHAPTERS
    ) {
      return {
        metadata,
        licenseStatus: "public_domain",
        offlinePermitted: true,
        providerType: stored.providerType,
        importedChaptersCount: importedCount,
        isAvailable: true,
        licenseReference: stored.licenseReference ?? metadata.officialSourceUrl,
        statusMessage: `${metadata.shortName} complete offline Bible ready (66 books · ${importedCount} of ${TOTAL_BIBLE_CHAPTERS} chapters cached).`,
      };
    }

    if (importedCount > 0 && importedCount < TOTAL_BIBLE_CHAPTERS) {
      return {
        metadata,
        licenseStatus: "public_domain",
        offlinePermitted: true,
        providerType: stored?.providerType ?? "public_domain_archive",
        importedChaptersCount: importedCount,
        isAvailable: false,
        licenseReference: stored?.licenseReference ?? metadata.officialSourceUrl,
        statusMessage: `Partial ${metadata.shortName} import (${importedCount} of ${TOTAL_BIBLE_CHAPTERS} chapters). Retry import to finish offline installation.`,
      };
    }

    return {
      metadata,
      licenseStatus: "public_domain",
      offlinePermitted: true,
      providerType: "none",
      importedChaptersCount: 0,
      isAvailable: false,
      licenseReference: metadata.officialSourceUrl,
      statusMessage: `${metadata.name} (${metadata.shortName}) is Public Domain and ready to install offline (66 books · 1,189 chapters from eBible.org).`,
    };
  }

  if (stored && importedCount > 0 && stored.offlinePermitted) {
    return {
      metadata,
      licenseStatus: stored.licenseStatus,
      offlinePermitted: true,
      providerType: stored.providerType,
      importedChaptersCount: importedCount,
      isAvailable: true,
      licenseReference: stored.licenseReference,
      statusMessage: `${metadata.shortName} offline access ready (${importedCount} of ${TOTAL_BIBLE_CHAPTERS} chapters cached).`,
    };
  }

  if (adapter) {
    return {
      metadata,
      licenseStatus: "authorized_provider",
      offlinePermitted: adapter.offlinePermitted,
      providerType: "authorized_api",
      importedChaptersCount: importedCount,
      isAvailable: true,
      licenseReference: adapter.licenseReference,
      statusMessage: adapter.offlinePermitted
        ? `${metadata.shortName} connected via authorized provider (${adapter.label}) with offline caching permitted.`
        : `${metadata.shortName} connected via authorized provider (${adapter.label}); streaming only (offline storage disabled by license).`,
    };
  }

  return {
    metadata,
    licenseStatus: "unlicensed",
    offlinePermitted: false,
    providerType: "none",
    importedChaptersCount: 0,
    isAvailable: false,
    statusMessage: `${metadata.name} (${metadata.shortName}) requires an authorized content provider or legally licensed digital Bible file permitting app/offline use.`,
  };
}

export async function loadBibleChapter(
  translationCode: string,
  book: string,
  chapter: number,
  options: {
    profileId?: ProfileId;
    db?: TogetherStrongerDb;
  } = {},
): Promise<BibleChapterResult> {
  const code = translationCode.trim().toUpperCase();
  const db = options.db ?? getDatabase();
  const meta = getTranslationMetadata(code);
  const bookMeta = BOOK_BY_LOWER.get(book.trim().toLowerCase());
  const canonicalBook = bookMeta?.name ?? book.trim();

  // 1. Check permitted local IndexedDB chapter cache first (avoids re-downloading)
  const storedTranslation = await db.bibleTranslations.get(code);
  const cachedChapter = await db.bibleChapters.get(
    `${code}:${canonicalBook}:${chapter}`,
  );
  if (
    cachedChapter &&
    cachedChapter.verses.length > 0 &&
    storedTranslation?.offlinePermitted &&
    storedTranslation?.isAvailable
  ) {
    return {
      status: "available",
      translationCode: code,
      book: canonicalBook,
      chapter,
      verses: cachedChapter.verses,
      sourceLabel: cachedChapter.sourceLabel,
      offlineCached: true,
      offlinePermitted: true,
    };
  }

  // 2. Fallback to authorized runtime provider if registered
  const adapter = findMatchingAdapter(code);
  if (adapter) {
    const fetched = await adapter.fetchChapter(code, canonicalBook, chapter);
    if (fetched && fetched.length > 0) {
      // Cache locally ONLY if the license permits offline storage
      if (adapter.offlinePermitted && bookMeta) {
        const now = new Date().toISOString();
        const profileId = options.profileId ?? "female";
        await db.bibleChapters.put({
          id: `${code}:${canonicalBook}:${chapter}`,
          translationCode: code,
          book: canonicalBook,
          bookOrder: bookMeta.order,
          testament: bookMeta.testament,
          chapter,
          verses: fetched,
          sourceLabel: adapter.label,
          licenseReference: adapter.licenseReference,
          createdAt: now,
          updatedAt: now,
          createdBy: profileId,
          updatedBy: profileId,
          visibility: "shared",
          syncStatus: "local",
        });

        const count = await db.bibleChapters
          .where("translationCode")
          .equals(code)
          .count();
        await db.bibleTranslations.put({
          id: code,
          code,
          name: meta.name,
          language: meta.language,
          copyrightHolder: meta.copyrightHolder,
          licenseStatus: "authorized_provider",
          licenseReference: adapter.licenseReference,
          offlinePermitted: true,
          providerType: "authorized_api",
          importedChaptersCount: count,
          isAvailable: true,
          createdAt: storedTranslation?.createdAt ?? now,
          updatedAt: now,
          createdBy: storedTranslation?.createdBy ?? profileId,
          updatedBy: profileId,
          visibility: "shared",
          syncStatus: "local",
        });
      }

      return {
        status: "available",
        translationCode: code,
        book: canonicalBook,
        chapter,
        verses: fetched,
        sourceLabel: adapter.label,
        offlineCached: adapter.offlinePermitted,
        offlinePermitted: adapter.offlinePermitted,
      };
    }
  }

  const isPublicDomainWeb = code === "WEB" || !meta.requiresAuthorization;
  return {
    status: "authorization_required",
    translationCode: code,
    book: canonicalBook,
    chapter,
    verses: [],
    offlineCached: false,
    offlinePermitted: isPublicDomainWeb,
    message: isPublicDomainWeb
      ? `${meta.name} (${meta.shortName}) offline content is not yet installed locally. Install the official eBible.org (engwebp) archive to read offline.`
      : `${meta.name} (${meta.shortName}) requires authorized content access. No fabricated or unauthorized scripture text is displayed.`,
  };
}

export async function searchAvailableBibleText(
  translationCode: string,
  query: string,
  db: TogetherStrongerDb = getDatabase(),
): Promise<BibleTextSearchHit[]> {
  const clean = query.trim().toLowerCase();
  if (!clean || clean.length < 2) return [];

  const code = translationCode.trim().toUpperCase();
  const storedTranslation = await db.bibleTranslations.get(code);
  const hits: BibleTextSearchHit[] = [];

  if (storedTranslation?.offlinePermitted && storedTranslation?.isAvailable) {
    const chapters = await db.bibleChapters
      .where("translationCode")
      .equals(code)
      .toArray();
    chapters.sort((a, b) =>
      a.bookOrder !== b.bookOrder ? a.bookOrder - b.bookOrder : a.chapter - b.chapter,
    );

    for (const ch of chapters) {
      for (const v of ch.verses) {
        if (v.text.toLowerCase().includes(clean)) {
          hits.push({
            translationCode: code,
            book: ch.book,
            chapter: ch.chapter,
            verse: v.verse,
            text: v.text,
            reference: `${ch.book} ${ch.chapter}:${v.verse}`,
          });
          if (hits.length >= 40) return hits;
        }
      }
    }
    return hits;
  }

  const adapter = findMatchingAdapter(code);
  if (adapter?.searchText) {
    return adapter.searchText(code, query.trim());
  }

  return [];
}
