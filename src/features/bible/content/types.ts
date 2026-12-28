import type {
  BibleContentProviderType,
  BibleTranslationLicenseStatus,
  BibleVerseContentItem,
} from "../../../lib/database/schema.ts";

export interface TranslationMetadata {
  code: string;
  name: string;
  shortName: string;
  language: string;
  copyrightHolder: string;
  copyrightNotice: string;
  requiresAuthorization: boolean;
  offlinePermittedByDefault?: boolean;
  testamentCoverage?: string;
  totalBooks?: number;
  totalChapters?: number;
  licenseLabel?: string;
  officialSourceUrl?: string;
}

export interface TranslationAvailabilityStatus {
  metadata: TranslationMetadata;
  licenseStatus: BibleTranslationLicenseStatus;
  offlinePermitted: boolean;
  providerType: BibleContentProviderType;
  importedChaptersCount: number;
  isAvailable: boolean;
  licenseReference?: string;
  statusMessage: string;
}

export interface BibleChapterResult {
  status: "available" | "authorization_required";
  translationCode: string;
  book: string;
  chapter: number;
  verses: BibleVerseContentItem[];
  sourceLabel?: string;
  offlineCached: boolean;
  offlinePermitted: boolean;
  message?: string;
}

export interface BibleTextSearchHit {
  translationCode: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
  reference: string;
}

export interface LicensedChapterInput {
  book: string;
  chapter: number;
  verses: BibleVerseContentItem[];
}

export interface LicensedBibleImportPayload {
  schemaVersion: 1;
  translationCode: string;
  translationName?: string;
  license: {
    authorized: boolean;
    offlinePermitted: boolean;
    licenseHolder: string;
    licenseReference: string;
    notes?: string;
  };
  chapters: LicensedChapterInput[];
}

export interface LicensedImportProgress {
  processed: number;
  total: number;
  percent: number;
  importedCount: number;
  skippedDuplicates: number;
  completedCount: number;
  failedCount: number;
  currentBook?: string;
}

export interface LicensedImportValidationResult {
  valid: boolean;
  error?: string;
  payload?: LicensedBibleImportPayload;
}

export interface AuthorizedBibleAdapter {
  id: string;
  label: string;
  supportedTranslations: string[];
  offlinePermitted: boolean;
  licenseReference: string;
  fetchChapter: (
    translationCode: string,
    book: string,
    chapter: number,
  ) => Promise<BibleVerseContentItem[] | null>;
  searchText?: (
    translationCode: string,
    query: string,
  ) => Promise<BibleTextSearchHit[]>;
}
