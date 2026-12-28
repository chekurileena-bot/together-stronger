"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  HardDrive,
  Lock,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  downloadDatabaseBackup,
  estimateBackupExportSize,
  exportDatabaseBackup,
  type BackupSizeEstimate,
  type DatabaseBackupPayloadV2,
} from "@/lib/database/backup/export";
import {
  applyBackupImport,
  inspectBackupImport,
  type BackupImportSummary,
  type BackupRestoreMode,
} from "@/lib/database/backup/import";
import {
  clearAllDatabaseRecords,
  getStorageManagerReport,
  requestPersistentStorage,
  resetAllLocalData,
  type StorageManagerReport,
} from "@/lib/database/storage/storage-manager";

function formatBytes(bytes: number | null): string {
  if (bytes === null) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function LocalSettingsPanel() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [report, setReport] = useState<StorageManagerReport | null>(null);
  const [backupEstimate, setBackupEstimate] =
    useState<BackupSizeEstimate | null>(null);
  const [includePhotos, setIncludePhotos] = useState(true);
  const [includeBibleChapters, setIncludeBibleChapters] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [pendingImport, setPendingImport] = useState<{
    payload: DatabaseBackupPayloadV2;
    summary: BackupImportSummary;
  } | null>(null);

  const [confirmDanger, setConfirmDanger] = useState<
    "clear-data" | "reset-app" | null
  >(null);

  const refreshReport = useCallback(async () => {
    const [next, sizeEst] = await Promise.all([
      getStorageManagerReport(),
      estimateBackupExportSize({ includeBibleChapters: true }),
    ]);
    setReport(next);
    setBackupEstimate(sizeEst);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      getStorageManagerReport(),
      estimateBackupExportSize({ includeBibleChapters: true }),
    ]).then(([next, sizeEst]) => {
      if (!cancelled) {
        setReport(next);
        setBackupEstimate(sizeEst);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleRequestPersist() {
    setBusy(true);
    setStatus(null);
    try {
      const res = await requestPersistentStorage();
      await refreshReport();
      setStatus({
        type: res.granted ? "success" : "error",
        text: res.message,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleExportBackup() {
    setBusy(true);
    setStatus(null);
    try {
      const payload = await exportDatabaseBackup({
        includePhotos,
        includeBibleChapters,
      });
      const fileName = downloadDatabaseBackup(payload);
      await refreshReport();
      const photoCount =
        payload.photos.mealPhotos.length +
        payload.photos.memoryPhotos.length +
        payload.photos.journalPhotos.length;
      setStatus({
        type: "success",
        text: includePhotos
          ? `Downloaded full backup "${fileName}" (${photoCount} photo(s) included).`
          : `Downloaded data-only backup "${fileName}" (photos excluded).`,
      });
    } catch (error) {
      setStatus({
        type: "error",
        text:
          error instanceof Error ? error.message : "Could not export backup.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSelectBackupFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setBusy(true);
    setStatus(null);
    setPendingImport(null);

    try {
      const text = await file.text();
      const result = await inspectBackupImport(text);
      if (!result.valid) {
        setStatus({ type: "error", text: result.error });
        return;
      }

      setPendingImport({
        payload: result.payload,
        summary: result.summary,
      });
    } catch {
      setStatus({
        type: "error",
        text: "Could not read the selected backup file.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmImport(mode: BackupRestoreMode) {
    if (!pendingImport) return;
    setBusy(true);
    setStatus(null);
    try {
      const res = await applyBackupImport(pendingImport.payload, mode);
      await refreshReport();
      setStatus({
        type: "success",
        text:
          mode === "replace_all"
            ? `Replaced local database with ${res.importedRecords} record(s) and ${res.importedPhotos} photo(s).`
            : `Merged ${res.importedRecords} new record(s) and ${res.importedPhotos} new photo(s) (${res.skippedDuplicates} duplicate(s) skipped).`,
      });
      setPendingImport(null);
    } catch (error) {
      setStatus({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to import backup.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleClearOrReset(action: "clear-data" | "reset-app") {
    setBusy(true);
    setStatus(null);
    try {
      if (action === "clear-data") {
        await clearAllDatabaseRecords();
        setStatus({
          type: "success",
          text: "Cleared all IndexedDB tables and photos.",
        });
      } else {
        await resetAllLocalData();
        setStatus({
          type: "success",
          text: "Reset all IndexedDB records, photos, and local profile preferences.",
        });
      }
      setConfirmDanger(null);
      await refreshReport();
    } catch (error) {
      setStatus({
        type: "error",
        text:
          error instanceof Error ? error.message : "Failed to clear data.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {status ? (
        <div
          role={status.type === "error" ? "alert" : "status"}
          className={
            status.type === "error"
              ? "flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-pastel-pink/75 p-4 text-sm text-[#6B2532]"
              : "flex items-start gap-2.5 rounded-2xl border border-border bg-pastel-mint/80 p-4 text-sm text-[#244A3A]"
          }
        >
          {status.type === "error" ? (
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
          ) : (
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      ) : null}

      <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <HardDrive className="size-5 text-primary" />
                IndexedDB Storage Management
              </CardTitle>
              <CardDescription>
                Live estimates from <code>navigator.storage.estimate()</code>{" "}
                plus compressed photo measurements across meals, memories, and
                journals.
              </CardDescription>
            </div>
            <Badge className="rounded-full bg-pastel-blue text-[#263F59]">
              {report ? `${report.totalRecords} total rows` : "Measuring..."}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-2xl bg-pastel-cream/90 p-3.5">
              <p className="text-xs text-muted-foreground">Estimated used</p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {report
                  ? report.estimateSupported
                    ? formatBytes(report.usageBytes)
                    : "Not supported"
                  : "..."}
              </p>
            </div>
            <div className="rounded-2xl bg-pastel-cream/90 p-3.5">
              <p className="text-xs text-muted-foreground">Available quota</p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {report
                  ? report.estimateSupported
                    ? formatBytes(report.quotaBytes)
                    : "Not supported"
                  : "..."}
              </p>
            </div>
            <div className="rounded-2xl bg-pastel-cream/90 p-3.5">
              <p className="text-xs text-muted-foreground">Image storage</p>
              <p className="mt-1 font-mono text-sm font-semibold">
                {report
                  ? `${report.images.totalPhotoCount} (${formatBytes(report.images.totalPhotoBytes)})`
                  : "..."}
              </p>
            </div>
            <div className="rounded-2xl bg-pastel-cream/90 p-3.5">
              <p className="text-xs text-muted-foreground">Last backup</p>
              <p className="mt-1 text-sm font-semibold">
                {report?.lastBackupAt
                  ? new Date(report.lastBackupAt).toLocaleDateString()
                  : "Never"}
              </p>
            </div>
          </div>

          {report ? (
            <p className="text-xs text-muted-foreground">
              Photo breakdown: {report.images.mealPhotoCount} meal,{" "}
              {report.images.memoryPhotoCount} memory, and{" "}
              {report.images.journalPhotoCount} journal attachment(s).
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/70 bg-pastel-lavender/45 p-3.5 text-xs">
            <div className="space-y-0.5 text-[#3B3054]">
              <p className="font-semibold">
                Persistent Storage:{" "}
                {report?.persisted === true
                  ? "Granted"
                  : report?.persisted === false
                    ? "Best-effort (not granted)"
                    : "Unknown / unsupported"}
              </p>
              <p>
                Requesting <code>navigator.storage.persist()</code> asks the
                browser not to evict IndexedDB data automatically, though
                browser approval is not guaranteed.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={busy || !report?.persistSupported}
              onClick={() => void handleRequestPersist()}
              className="rounded-xl bg-white/90"
            >
              <Lock className="mr-1.5 size-3.5" />
              Request persistent storage
            </Button>
          </div>

          {report?.isWarning && report.warningMessage ? (
            <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300/60 bg-pastel-peach p-3.5 text-sm text-[#543824]">
              <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              <span>{report.warningMessage}</span>
            </div>
          ) : null}

          {report?.backupReminder && report.backupReminderMessage ? (
            <div className="flex items-start gap-2.5 rounded-2xl bg-pastel-mint/70 p-3.5 text-sm text-[#244A3A]">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <span>{report.backupReminderMessage}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            Versioned Backup &amp; Restore
          </CardTitle>
          <CardDescription>
            Export IndexedDB stores as versioned JSON (with optional embedded
            photos), inspect duplicates before restoring, and choose merge or
            replace.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center gap-2.5 text-sm text-foreground">
            <input
              type="checkbox"
              checked={includePhotos}
              onChange={(e) => setIncludePhotos(e.target.checked)}
              className="size-4 rounded border-border accent-primary"
            />
            Include photos in JSON export (uncheck for a smaller text-only
            backup)
          </label>

          {backupEstimate && backupEstimate.bibleChaptersCount > 0 ? (
            <div className="space-y-2 rounded-2xl border border-border/70 bg-pastel-cream/85 p-3.5 text-xs text-foreground">
              <label className="flex items-center gap-2.5 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={includeBibleChapters}
                  onChange={(e) => setIncludeBibleChapters(e.target.checked)}
                  className="size-4 rounded border-border accent-primary"
                />
                Include offline Bible chapters (
                {backupEstimate.bibleChaptersCount} chapter(s) · ~
                {formatBytes(backupEstimate.bibleChaptersBytes)})
              </label>
              <p className="text-muted-foreground">
                Estimated backup size before photos:{" "}
                <strong>
                  {formatBytes(
                    includeBibleChapters
                      ? backupEstimate.totalEstimatedBytes
                      : backupEstimate.totalEstimatedBytes -
                          backupEstimate.bibleChaptersBytes,
                  )}
                </strong>
                .{" "}
                {includeBibleChapters && backupEstimate.isLargeBackup
                  ? "Large backup notice: offline WEB chapters add ~4.5 MB to the JSON file. Uncheck this box to back up only your notes, bookmarks, highlights, reading plans, and habits."
                  : "Translation metadata, highlights, bookmarks, notes, and reading preferences are always preserved."}
              </p>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              disabled={busy}
              onClick={() => void handleExportBackup()}
              className="rounded-2xl bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              <Download className="mr-2 size-4" />
              Export JSON backup
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleSelectBackupFile(e)}
              className="hidden"
            />
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-2xl bg-white/90"
            >
              <Upload className="mr-2 size-4" />
              Import JSON backup
            </Button>
          </div>

          {pendingImport ? (
            <div className="space-y-3 rounded-2xl border border-border bg-pastel-peach/70 p-4 text-sm text-[#543824]">
              <p className="font-semibold">
                Confirm restore (schema v{pendingImport.summary.schemaVersion})
              </p>
              <ul className="space-y-1 text-xs">
                <li>
                  Workspace:{" "}
                  <strong>{pendingImport.summary.workspaceName}</strong>
                </li>
                <li>
                  Exported:{" "}
                  {new Date(pendingImport.summary.exportedAt).toLocaleString()}
                </li>
                <li>
                  Incoming: {pendingImport.summary.duplicates.incomingRecords}{" "}
                  record(s), {pendingImport.summary.duplicates.incomingPhotos}{" "}
                  photo(s)
                </li>
                <li>
                  Duplicate detection:{" "}
                  <strong>
                    {pendingImport.summary.duplicates.duplicateRecords}
                  </strong>{" "}
                  duplicate record(s) and{" "}
                  <strong>
                    {pendingImport.summary.duplicates.duplicatePhotos}
                  </strong>{" "}
                  duplicate photo(s) already in IndexedDB
                </li>
              </ul>

              <div className="flex flex-wrap gap-2 pt-1">
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void handleConfirmImport("merge_skip_duplicates")
                  }
                  className="rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  Merge (skip duplicates)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void handleConfirmImport("replace_all")}
                  className="rounded-xl border-destructive/40 bg-white/90 text-[#6B2532] hover:bg-pastel-pink/60"
                >
                  Replace all existing data
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setPendingImport(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="rounded-3xl border border-destructive/25 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-xl text-[#6B2532]">
            Clear Data &amp; Application Reset
          </CardTitle>
          <CardDescription>
            Clearing browser data permanently removes local IndexedDB records and
            photos unless you have a JSON backup.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmDanger("clear-data")}
              className="rounded-2xl border-destructive/30 text-[#6B2532] hover:bg-pastel-pink/60"
            >
              <Trash2 className="mr-2 size-4" />
              Clear all IndexedDB records
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmDanger("reset-app")}
              className="rounded-2xl border-destructive/30 text-[#6B2532] hover:bg-pastel-pink/60"
            >
              <RotateCcw className="mr-2 size-4" />
              Reset entire application
            </Button>
          </div>

          {confirmDanger ? (
            <div className="space-y-3 rounded-2xl border border-destructive/30 bg-pastel-pink/70 p-4 text-sm text-[#6B2532]">
              <p className="font-semibold">
                {confirmDanger === "clear-data"
                  ? "Confirm clearing all IndexedDB tables and photos?"
                  : "Confirm full application reset (clears IndexedDB and resets local profiles)?"}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleClearOrReset(confirmDanger)}
                  className="rounded-xl bg-[#9B2C3E] text-white hover:bg-[#822232]"
                >
                  Yes, permanently delete
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setConfirmDanger(null)}
                  className="rounded-xl"
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
