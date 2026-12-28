"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  Save,
  UserCheck,
  Users,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocalSettings } from "@/hooks/use-local-settings";
import { profilesRepository } from "@/lib/database/repositories/profiles.repository";
import type { ProfileId, ProfileRecord } from "@/lib/database/schema";
import {
  setActiveLocalProfile,
  updateLocalProfileName,
  updateLocalWorkspaceMeta,
} from "@/lib/storage/local-storage";
import { cn } from "@/lib/utils";

export function LocalProfileSwitcher() {
  const settings = useLocalSettings();
  const [dbProfiles, setDbProfiles] = useState<ProfileRecord[] | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [femaleName, setFemaleName] = useState<string | null>(null);
  const [maleName, setMaleName] = useState<string | null>(null);
  const [workspaceName, setWorkspaceName] = useState<string | null>(null);
  const [workspaceDesc, setWorkspaceDesc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void profilesRepository.listProfiles().then((rows) => {
      if (!cancelled) {
        setDbProfiles(rows);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const femaleDisplay =
    dbProfiles?.find((p) => p.id === "female")?.displayName ??
    settings.profiles.female.displayName;
  const maleDisplay =
    dbProfiles?.find((p) => p.id === "male")?.displayName ??
    settings.profiles.male.displayName;

  const activeName =
    settings.activeProfileId === "female" ? femaleDisplay : maleDisplay;

  async function handleSelectProfile(profileId: ProfileId) {
    setActiveLocalProfile(profileId);
    await profilesRepository.switchActiveProfile(profileId);
    const chosenName = profileId === "female" ? femaleDisplay : maleDisplay;
    setFeedback({
      type: "success",
      text: `Switched active profile to ${chosenName}. New entries and updates will record this profile.`,
    });
  }

  async function handleSaveProfiles(event: FormEvent) {
    event.preventDefault();
    try {
      const nextFemale = femaleName ?? femaleDisplay;
      const nextMale = maleName ?? maleDisplay;
      const nextWsName = workspaceName ?? settings.workspaceName;
      const nextWsDesc = workspaceDesc ?? settings.workspaceDescription;

      updateLocalProfileName("female", nextFemale);
      updateLocalProfileName("male", nextMale);
      updateLocalWorkspaceMeta(nextWsName, nextWsDesc);

      await profilesRepository.updateProfile("female", {
        displayName: nextFemale,
      });
      await profilesRepository.updateProfile("male", {
        displayName: nextMale,
      });

      const refreshed = await profilesRepository.listProfiles();
      setDbProfiles(refreshed);
      setFemaleName(null);
      setMaleName(null);
      setWorkspaceName(null);
      setWorkspaceDesc(null);

      setFeedback({
        type: "success",
        text: "Local profiles saved in IndexedDB and preferences updated.",
      });
    } catch (error) {
      setFeedback({
        type: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not save profile settings.",
      });
    }
  }

  return (
    <div className="space-y-6">
      <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-2xl">
                <Users className="size-5 text-primary" />
                Switch Active Local Profile
              </CardTitle>
              <CardDescription>
                Shared records are visible to both profiles, while private
                entries stay scoped to the profile that created them.
              </CardDescription>
            </div>
            <Badge
              className={cn(
                "rounded-full px-3 py-1 text-xs",
                settings.activeProfileId === "female"
                  ? "bg-pastel-pink text-[#4D2D3D]"
                  : "bg-pastel-blue text-[#263F59]",
              )}
            >
              Active: {activeName}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {(["female", "male"] as const).map((id) => {
              const display = id === "female" ? femaleDisplay : maleDisplay;
              const isActive = settings.activeProfileId === id;
              const isFemale = id === "female";

              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => void handleSelectProfile(id)}
                  aria-pressed={isActive}
                  className={cn(
                    "flex items-center justify-between rounded-2xl border p-4 text-left transition-all",
                    isActive
                      ? isFemale
                        ? "border-primary/40 bg-pastel-pink/85 text-[#4D2D3D] shadow-[var(--shadow-soft)]"
                        : "border-primary/40 bg-pastel-blue/85 text-[#263F59] shadow-[var(--shadow-soft)]"
                      : "border-border/70 bg-white/75 text-foreground hover:bg-white",
                  )}
                >
                  <div>
                    <p className="text-base font-semibold">{display}</p>
                    <p className="text-xs opacity-80">
                      {isFemale ? "Female local profile" : "Male local profile"}
                    </p>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "rounded-full",
                      isActive
                        ? "bg-white/85 text-foreground"
                        : "bg-pastel-cream text-muted-foreground",
                    )}
                  >
                    {isActive ? (
                      <span className="inline-flex items-center gap-1">
                        <UserCheck className="size-3" />
                        Active
                      </span>
                    ) : (
                      "Switch"
                    )}
                  </Badge>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-muted-foreground">
            Note: These are local browser profiles on this device—not securely
            authenticated cloud accounts.
          </p>
        </CardContent>
      </Card>

      <Card className="rounded-3xl border border-border/70 bg-white/85 shadow-[var(--shadow-card)] backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <HeartHandshake className="size-5 text-primary" />
            Workspace &amp; Profile Names
          </CardTitle>
          <CardDescription>
            Customize your shared planner title and both local profile names in
            IndexedDB.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSaveProfiles(e)} className="space-y-4">
            {feedback ? (
              <div
                role={feedback.type === "error" ? "alert" : "status"}
                className={cn(
                  "flex items-start gap-2.5 rounded-2xl border p-3 text-sm",
                  feedback.type === "error"
                    ? "border-destructive/25 bg-pastel-pink/70 text-[#6B2532]"
                    : "border-border bg-pastel-mint/75 text-[#244A3A]",
                )}
              >
                {feedback.type === "error" ? (
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                )}
                <span>{feedback.text}</span>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="female-profile-name">
                  Female profile name
                </Label>
                <Input
                  id="female-profile-name"
                  value={femaleName ?? femaleDisplay}
                  onChange={(e) => setFemaleName(e.target.value)}
                  maxLength={60}
                  required
                  className="h-10 rounded-2xl bg-white/90 px-3.5"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="male-profile-name">Male profile name</Label>
                <Input
                  id="male-profile-name"
                  value={maleName ?? maleDisplay}
                  onChange={(e) => setMaleName(e.target.value)}
                  maxLength={60}
                  required
                  className="h-10 rounded-2xl bg-white/90 px-3.5"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="local-ws-name">Workspace title</Label>
                <Input
                  id="local-ws-name"
                  value={workspaceName ?? settings.workspaceName}
                  onChange={(e) => setWorkspaceName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                  className="h-10 rounded-2xl bg-white/90 px-3.5"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="local-ws-desc">Shared intention</Label>
                <Input
                  id="local-ws-desc"
                  value={workspaceDesc ?? settings.workspaceDescription}
                  onChange={(e) => setWorkspaceDesc(e.target.value)}
                  maxLength={500}
                  className="h-10 rounded-2xl bg-white/90 px-3.5"
                />
              </div>
            </div>

            <Button
              type="submit"
              className="rounded-2xl bg-primary px-5 text-primary-foreground hover:bg-primary/90"
            >
              <Save className="mr-2 size-4" />
              Save local profiles
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
