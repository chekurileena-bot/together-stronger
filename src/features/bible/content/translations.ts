import type { TranslationMetadata } from "./types.ts";

/**
 * Translation metadata registry kept strictly separate from verse text.
 * Never claims a translation's verses are available unless authorized content
 * has actually been loaded or connected.
 */
export const TRANSLATION_CATALOG: TranslationMetadata[] = [
  {
    code: "WEB",
    name: "World English Bible",
    shortName: "WEB",
    language: "en",
    copyrightHolder: "Public Domain (eBible.org engwebp)",
    copyrightNotice:
      "The World English Bible (WEB) is in the Public Domain. Official Protestant 66-book edition sourced from eBible.org (engwebp). Offline reading and local storage are permitted.",
    requiresAuthorization: false,
    offlinePermittedByDefault: true,
    testamentCoverage: "Old Testament and New Testament",
    totalBooks: 66,
    totalChapters: 1189,
    licenseLabel: "Public Domain",
    officialSourceUrl: "https://ebible.org/Scriptures/details.php?id=engwebp",
  },
  {
    code: "NIV",
    name: "New International Version",
    shortName: "NIV",
    language: "en",
    copyrightHolder: "Biblica, Inc.",
    copyrightNotice:
      "The Holy Bible, New International Version (NIV) is copyrighted by Biblica, Inc. Authorized licensing is required for displaying or caching NIV text.",
    requiresAuthorization: true,
    offlinePermittedByDefault: false,
    testamentCoverage: "Old Testament and New Testament",
    totalBooks: 66,
    totalChapters: 1189,
    licenseLabel: "Copyrighted — Authorized License Required",
  },
];

export const DEFAULT_TRANSLATION_CODE = "NIV";

export function getTranslationMetadata(code: string): TranslationMetadata {
  const upper = code.trim().toUpperCase();
  return (
    TRANSLATION_CATALOG.find((t) => t.code === upper) ?? {
      code: upper || DEFAULT_TRANSLATION_CODE,
      name: upper === "NIV" ? "New International Version" : upper,
      shortName: upper || DEFAULT_TRANSLATION_CODE,
      language: "en",
      copyrightHolder: "Authorized Licensor",
      copyrightNotice:
        "Licensed Bible translation requiring authorized access.",
      requiresAuthorization: true,
    }
  );
}
