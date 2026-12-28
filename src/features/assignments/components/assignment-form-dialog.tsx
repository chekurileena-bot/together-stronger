"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Loader2, Paperclip, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getLocalDateIso, shiftIsoDate } from "@/features/dashboard/metrics";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { generateRecordId } from "@/lib/database/repositories/base.repository";
import { tasksRepository } from "@/lib/database/repositories/tasks.repository";
import type {
  AssignmentAttachment,
  AssignmentRecord,
  AssignmentStatus,
  ProfileId,
  RecordVisibility,
  TaskPriority,
} from "@/lib/database/schema";
import {
  blobToDataUrl,
  compressPhotoFile,
  validatePhotoFile,
} from "@/lib/database/storage/image-service";

const MAX_DOC_ATTACHMENT_BYTES = 1024 * 1024; // 1 MB for non-image attachments

interface AssignmentFormDialogProps {
  open: boolean;
  editingAssignment?: AssignmentRecord | null;
  onClose: () => void;
}

export function AssignmentFormDialog({
  open,
  editingAssignment,
  onClose,
}: AssignmentFormDialogProps) {
  const settings = useLocalSettings();
  const todayIso = getLocalDateIso();

  const [course, setCourse] = useState(editingAssignment?.course ?? "");
  const [title, setTitle] = useState(editingAssignment?.title ?? "");
  const [description, setDescription] = useState(
    editingAssignment?.description ?? "",
  );
  const [assignedTo, setAssignedTo] = useState<ProfileId | "both">(
    editingAssignment?.assignedTo ?? settings.activeProfileId,
  );
  const [visibility, setVisibility] = useState<RecordVisibility>(
    editingAssignment?.visibility ?? "shared",
  );
  const [startDate, setStartDate] = useState(
    editingAssignment?.startDate ?? todayIso,
  );
  const [dueDate, setDueDate] = useState(
    editingAssignment?.dueDate ?? shiftIsoDate(todayIso, 7),
  );
  const [priority, setPriority] = useState<TaskPriority>(
    editingAssignment?.priority ?? "medium",
  );
  const [status, setStatus] = useState<AssignmentStatus>(
    editingAssignment?.status ?? "not_started",
  );
  const [submittedAt, setSubmittedAt] = useState(
    editingAssignment?.submittedAt ?? "",
  );
  const [notes, setNotes] = useState(editingAssignment?.notes ?? "");
  const [attachments, setAttachments] = useState<AssignmentAttachment[]>(
    editingAssignment?.attachments ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleAttachmentUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setError(null);
    try {
      if (file.type.startsWith("image/")) {
        const check = validatePhotoFile(file);
        if (!check.valid) {
          setError(check.error ?? "Invalid image.");
          return;
        }
        const compressed = await compressPhotoFile(file);
        const dataUrl = await blobToDataUrl(compressed.blob);
        setAttachments((prev) => [
          ...prev,
          {
            id: generateRecordId(),
            fileName: file.name,
            mimeType: compressed.mimeType,
            size: compressed.compressedBytes,
            dataUrl,
          },
        ]);
        return;
      }

      if (file.size > MAX_DOC_ATTACHMENT_BYTES) {
        setError(
          "Non-image attachment exceeds 1 MB. Please compress or choose a smaller file.",
        );
        return;
      }

      const dataUrl = await blobToDataUrl(file);
      setAttachments((prev) => [
        ...prev,
        {
          id: generateRecordId(),
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          dataUrl,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not attach file.",
      );
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!course.trim() || !title.trim()) {
      setError("Please provide both a subject name and assignment title.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      // Completed does NOT automatically mark submitted
      const effectiveSubmittedAt =
        status === "submitted"
          ? submittedAt.trim() || todayIso
          : null;

      if (editingAssignment) {
        await tasksRepository.assignments.update(
          editingAssignment.id,
          {
            course: course.trim(),
            title: title.trim(),
            description: description.trim() || undefined,
            category: course.trim(),
            assignedTo,
            visibility,
            startDate,
            dueDate,
            priority,
            status,
            submittedAt: effectiveSubmittedAt,
            attachments,
            notes: notes.trim() || undefined,
          },
          settings.activeProfileId,
        );
      } else {
        await tasksRepository.assignments.create(
          {
            course: course.trim(),
            title: title.trim(),
            description: description.trim() || undefined,
            category: course.trim(),
            assignedTo,
            startDate,
            dueDate,
            priority,
            status,
            submittedAt: effectiveSubmittedAt,
            attachments,
            notes: notes.trim() || undefined,
          },
          {
            profileId: settings.activeProfileId,
            visibility,
          },
        );
      }
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save assignment.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={editingAssignment ? "Edit assignment" : "Add assignment"}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-xs"
    >
      <div className="my-8 w-full max-w-lg rounded-3xl border border-border bg-popover p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="font-heading text-xl font-semibold text-foreground">
            {editingAssignment ? "Edit Assignment" : "New Assignment"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex size-8 items-center justify-center rounded-xl border border-border bg-white/80 dark:bg-card"
          >
            <X className="size-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
          {error ? (
            <p className="rounded-2xl bg-pastel-pink/80 p-3 text-xs text-[#6B2532]">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assign-subject">Subject name</Label>
              <Input
                id="assign-subject"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="e.g., Data Structures"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="assign-title">Assignment title</Label>
              <Input
                id="assign-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Lab Report 4"
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-desc">Description</Label>
            <textarea
              id="assign-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Requirements, rubric, or scope"
              className="w-full rounded-2xl border border-input bg-white/90 px-3 py-2 text-sm outline-none focus:border-ring dark:bg-card"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="assign-start">Start date</Label>
              <Input
                id="assign-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assign-due">Submission deadline</Label>
              <Input
                id="assign-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor="assign-status" className="text-xs">
                Status
              </Label>
              <select
                id="assign-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="submitted">Submitted</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="assign-priority" className="text-xs">
                Priority
              </Label>
              <select
                id="assign-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="assign-profile" className="text-xs">
                Assigned
              </Label>
              <select
                id="assign-profile"
                value={assignedTo}
                onChange={(e) =>
                  setAssignedTo(e.target.value as ProfileId | "both")
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="female">
                  {settings.profiles.female.displayName}
                </option>
                <option value="male">
                  {settings.profiles.male.displayName}
                </option>
                <option value="both">Both</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="assign-vis" className="text-xs">
                Visibility
              </Label>
              <select
                id="assign-vis"
                value={visibility}
                onChange={(e) =>
                  setVisibility(e.target.value as RecordVisibility)
                }
                className="h-9 w-full rounded-xl border border-input bg-white/90 px-2 text-xs dark:bg-card"
              >
                <option value="shared">Shared</option>
                <option value="private">Private</option>
              </select>
            </div>
          </div>

          {status === "submitted" ? (
            <div className="space-y-1.5">
              <Label htmlFor="assign-sub-date">Submission date</Label>
              <Input
                id="assign-sub-date"
                type="date"
                value={submittedAt || todayIso}
                onChange={(e) => setSubmittedAt(e.target.value)}
                className="h-10 rounded-2xl bg-white/90 dark:bg-card"
              />
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="assign-notes">Notes</Label>
            <Input
              id="assign-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Professor feedback, links, or study reminders"
              className="h-10 rounded-2xl bg-white/90 dark:bg-card"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Attachments</Label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-white/80 px-3 py-1.5 text-xs font-medium hover:bg-pastel-cream dark:bg-card">
                <Paperclip className="size-3.5" />
                Attach file
                <input
                  type="file"
                  onChange={(e) => void handleAttachmentUpload(e)}
                  className="hidden"
                />
              </label>
            </div>
            {attachments.length > 0 ? (
              <ul className="space-y-1.5">
                {attachments.map((att) => (
                  <li
                    key={att.id}
                    className="flex items-center justify-between rounded-xl bg-pastel-cream/70 px-3 py-1.5 text-xs dark:bg-muted/25"
                  >
                    <span className="truncate">
                      {att.fileName} ({(att.size / 1024).toFixed(1)} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAttachments((prev) =>
                          prev.filter((item) => item.id !== att.id),
                        )
                      }
                      aria-label={`Remove ${att.fileName}`}
                      className="text-destructive"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              className="rounded-2xl"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="rounded-2xl bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              {saving ? (
                <Loader2 className="mr-2 size-4 animate-spin" />
              ) : editingAssignment ? (
                <Save className="mr-2 size-4" />
              ) : (
                <Plus className="mr-2 size-4" />
              )}
              {editingAssignment ? "Save changes" : "Add assignment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
