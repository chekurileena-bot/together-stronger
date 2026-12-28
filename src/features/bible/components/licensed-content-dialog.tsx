"use client";

import { useState, type ChangeEvent } from "react";
import {
  BookOpen,
  CheckCircle2,
  Download,
  FileUp,
  KeyRound,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { bibleRepository } from "@/lib/database/repositories/bible.repository";
import {
  importBibleContent,
  installOfficialWebBibleOffline,
  validateBibleImportPayload,
} from "../content/niv-provider";
import type {
  LicensedImportProgress,
  TranslationAvailabilityStatus,
} from "../content/types";
import { buildOfficialWebPayloadFromUsfmFiles } from "../content/usfm-parser";
import { TOTAL_BIBLE_CHAPTERS } from "../reader-logic";

interface LicensedContentDialogProps {
  open: boolean;
  translationStatus: TranslationAvailabilityStatus;
  onClose: () => void;
}

const LICENSED_FORMAT_EXAMPLE = `{
  "schemaVersion": 1,
  "translationCode": "NIV",
  "translationName": "New International Version",
  "license": {
    "authorized": true,
    "offlinePermitted": true,
    "licenseHolder": "Your Licensed Organization / Biblica Licensee",
    "licenseReference": "LICENSE-ID-0001"
  },
  "chapters": [
    {
      "book": "Genesis",
      "chapter": 1,
      "verses": [
        { "verse": 1, "text": "<Licensed NIV verse text>" }
      ]
    }
  ]
}`;

export function LicensedContentDialog({
  open,
  translationStatus,
  onClose,
}: LicensedContentDialogProps) {
  const settings = useLocalSettings();
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<LicensedImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [showSchema, setShowSchema] = useState(false);

  if (!open) return null;

  const isWeb = translationStatus.metadata.code === "WEB";

  async function handleInstallBundledWeb() {
    setError(null);
    setProgress(null);
    setImporting(true);
    try {
      const result = await installOfficialWebBibleOffline(
        {
          profileId: settings.activeProfileId,
          replaceExisting,
        },
        (step) => setProgress(step),
      );
      setProgress(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not complete offline WEB installation. You can safely retry.",
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const fileList = event.target.files;
    const files = fileList ? Array.from(fileList) : [];
    event.target.value = "";
    if (files.length === 0) return;

    setError(null);
    setProgress(null);
    setImporting(true);

    try {
      const hasUsfm = files.some((f) =>
        /\.(usfm|sfm)$/i.test(f.name.toLowerCase()),
      );

      let payloadToImport: unknown;

      if (hasUsfm) {
        const readFiles = await Promise.all(
          files.map(async (f) => ({
            name: f.name,
            content: await f.text(),
          })),
        );
        payloadToImport = buildOfficialWebPayloadFromUsfmFiles(readFiles);
      } else {
        const file = files[0];
        if (!file.name.toLowerCase().endsWith(".json")) {
          throw new Error(
            "Please select a .json file or official eBible.org .usfm files.",
          );
        }
        const text = await file.text();
        payloadToImport = JSON.parse(text);
      }

      const requireComplete =
        (payloadToImport as { translationCode?: string })?.translationCode ===
        "WEB";
      const validation = validateBibleImportPayload(payloadToImport, {
        requireCompleteCanon: requireComplete,
      });
      if (!validation.valid) {
        throw new Error(validation.error ?? "Invalid Bible content file.");
      }

      const result = await importBibleContent(
        payloadToImport,
        {
          profileId: settings.activeProfileId,
          replaceExisting,
          requireCompleteCanon: requireComplete,
        },
        (step) => setProgress(step),
      );
      setProgress(result);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not import Bible content.",
      );
    } finally {
      setImporting(false);
    }
  }

  async function handleClearTranslation() {
    await bibleRepository.clearTranslationCache(
      translationStatus.metadata.code,
    );
    setConfirmClear(false);
    setProgress(null);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${translationStatus.metadata.shortName} Offline Content and Import`}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-2xl rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-2xl bg-pastel-lavender text-[#3B3054]">
              {isWeb ? (
                <BookOpen className="size-4" />
              ) : (
                <KeyRound className="size-4" />
              )}
            </span>
            <div>
              <h2 className="font-heading text-xl font-semibold text-foreground">
                {translationStatus.metadata.name} ({translationStatus.metadata.shortName}) Offline Setup
              </h2>
              <p className="text-xs text-muted-foreground">
                {isWeb
                  ? "Public Domain · Official eBible.org engwebp (66 books · 1,189 chapters)"
                  : "Copyright & offline licensing integration for local-first reading"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-white/80 dark:bg-card"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Attribution / License status */}
          <div className="space-y-2 rounded-2xl border border-border/70 bg-pastel-cream/70 p-4 dark:bg-card/70">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge
                className={
                  translationStatus.isAvailable
                    ? "rounded-full bg-pastel-mint text-[#1D4E3B]"
                    : "rounded-full bg-pastel-peach text-[#6B3B1E]"
                }
              >
                {translationStatus.isAvailable
                  ? "Offline Ready"
                  : isWeb
                    ? "Ready to Install"
                    : "Authorized Access Required"}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground">
                {translationStatus.importedChaptersCount} / {TOTAL_BIBLE_CHAPTERS} chapters cached
              </span>
            </div>
            <p className="text-xs leading-relaxed text-foreground">
              {translationStatus.statusMessage}
            </p>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {translationStatus.metadata.copyrightNotice}
            </p>
          </div>

          {error ? (
            <div className="flex items-start gap-2 rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          ) : null}

          {/* WEB one-click official install + USFM/JSON file import */}
          <div className="space-y-3 rounded-2xl border border-border/70 bg-white/85 p-4 dark:bg-card/85">
            {isWeb ? (
              <div className="space-y-2 border-b border-border/60 pb-3">
                <h3 className="text-sm font-semibold text-foreground">
                  Official eBible.org World English Bible (engwebp)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Install all 66 books (1,189 chapters) locally into IndexedDB
                  so the full Bible works completely offline. Interrupted
                  imports resume cleanly without duplicates.
                </p>
                <Button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleInstallBundledWeb()}
                  className="rounded-2xl bg-pastel-mint text-xs font-semibold text-[#1D4E3B] hover:bg-pastel-mint/90"
                >
                  {importing ? (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  ) : (
                    <Download className="mr-1.5 size-4" />
                  )}
                  {translationStatus.importedChaptersCount > 0 &&
                  !translationStatus.isAvailable
                    ? "Retry / Finish WEB Offline Install"
                    : translationStatus.isAvailable
                      ? "Verify / Re-check WEB Offline Install"
                      : "Install Complete WEB Offline (66 Books)"}
                </Button>
              </div>
            ) : null}

            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground">
                {isWeb
                  ? "Or Import Official eBible.org USFM / JSON Files"
                  : "Import Legally Licensed Offline Bible File (.json)"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {isWeb
                  ? "Select all 66 canonical .usfm files from eBible.org engwebp_usfm.zip or a validated WEB .json archive."
                  : "Only files declaring license.authorized: true and license.offlinePermitted: true are stored in IndexedDB."}
              </p>
            </div>

            <label className="flex items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={replaceExisting}
                onChange={(e) => setReplaceExisting(e.target.checked)}
                className="size-4 rounded border-border accent-primary"
              />
              Replace existing cached chapters on duplicate
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-2xl bg-pastel-lavender px-4 py-2 text-xs font-semibold text-[#3B3054] transition-opacity hover:opacity-90">
                {importing ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <FileUp className="size-4" />
                )}
                <span>
                  {importing
                    ? "Validating & Importing..."
                    : isWeb
                      ? "Choose USFM / JSON Files"
                      : "Choose Licensed JSON File"}
                </span>
                <input
                  type="file"
                  multiple={isWeb}
                  accept={
                    isWeb
                      ? "application/json,.json,.usfm,.sfm"
                      : "application/json,.json"
                  }
                  disabled={importing}
                  onChange={(e) => void handleFileSelect(e)}
                  className="sr-only"
                />
              </label>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowSchema((prev) => !prev)}
                className="rounded-2xl text-xs"
              >
                {showSchema ? "Hide JSON Format" : "View JSON Format"}
              </Button>
            </div>

            {progress ? (
              <div className="space-y-1.5 rounded-2xl bg-pastel-mint/55 p-3 text-xs text-[#1D4E3B]">
                <div className="flex items-center justify-between font-semibold">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="size-4" />
                    Import progress: {progress.percent}%
                    {progress.currentBook ? ` (${progress.currentBook})` : ""}
                  </span>
                  <span>
                    {progress.processed}/{progress.total} chapters
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className="h-full rounded-full bg-[#1D4E3B] transition-all"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
                <p className="text-[11px]">
                  Completed: {progress.completedCount} · New:{" "}
                  {progress.importedCount} · Skipped duplicates:{" "}
                  {progress.skippedDuplicates} · Failed: {progress.failedCount}
                </p>
              </div>
            ) : null}

            {showSchema ? (
              <pre className="max-h-52 overflow-auto rounded-2xl border border-border bg-muted/40 p-3 text-[11px] leading-relaxed text-foreground">
                {LICENSED_FORMAT_EXAMPLE}
              </pre>
            ) : null}
          </div>

          {translationStatus.importedChaptersCount > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-white/75 p-3.5 text-xs dark:bg-card/75">
              <span className="text-muted-foreground">
                {translationStatus.importedChaptersCount} offline chapter(s)
                stored in IndexedDB for {translationStatus.metadata.shortName}.
              </span>

              {confirmClear ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => void handleClearTranslation()}
                    className="rounded-xl text-xs"
                  >
                    Confirm Clear
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-xl text-xs"
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setConfirmClear(true)}
                  className="rounded-xl text-xs text-destructive"
                >
                  <Trash2 className="mr-1 size-3.5" />
                  Remove Cached Content
                </Button>
              )}
            </div>
          ) : null}

          <div className="flex justify-end">
            <Button
              type="button"
              onClick={onClose}
              className="rounded-2xl bg-pastel-mint text-[#1D4E3B]"
            >
              Done
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
