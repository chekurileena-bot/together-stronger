import Link from "next/link";
import { ArrowLeft, Settings, Users } from "lucide-react";
import { PlannerShell } from "@/components/layout/planner-shell";
import { Badge } from "@/components/ui/badge";
import { LocalPhotoUploader } from "@/features/memories/components/local-photo-uploader";
import { NotificationPreferencesCard } from "@/features/notifications/components/notification-preferences-card";
import { LocalSettingsPanel } from "@/features/workspace/components/local-settings-panel";
import { LocalStorageNotice } from "@/features/workspace/components/local-storage-notice";

export default function SettingsPage() {
  return (
    <PlannerShell className="gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-pastel-blue text-[#263F59] shadow-[var(--shadow-soft)]">
            <Settings className="size-5" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-heading text-2xl font-semibold text-foreground sm:text-3xl">
                Storage, Backups &amp; Settings
              </h1>
              <Badge className="rounded-full bg-pastel-lavender text-[#3B3054]">
                IndexedDB + JSON
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              Manage local browser storage, photo compression, backups, and
              application reset.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-10 items-center justify-center rounded-2xl border border-border bg-white/85 px-4 text-sm font-medium text-foreground hover:bg-pastel-cream dark:bg-card"
          >
            <ArrowLeft className="mr-1.5 size-4" />
            Dashboard
          </Link>
          <Link
            href="/workspace"
            className="inline-flex h-10 items-center justify-center rounded-2xl bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[var(--shadow-soft)] hover:bg-primary/90"
          >
            <Users className="mr-1.5 size-4" />
            Profiles &amp; Workspace
          </Link>
        </div>
      </header>

      <LocalStorageNotice />

      <LocalSettingsPanel />

      <NotificationPreferencesCard />

      <LocalPhotoUploader />
    </PlannerShell>
  );
}
