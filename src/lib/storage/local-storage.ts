import type {
  LocalProfile,
  LocalProfileId,
  LocalWorkspaceSettings,
  NotificationPreferences,
} from "./storage-types";

export const LOCAL_SETTINGS_STORAGE_KEY = "together-stronger:settings:v1";
const SETTINGS_CHANGE_EVENT = "ts-local-settings-change";

export function createDefaultNotificationPreferences(): NotificationPreferences {
  return {
    enabled: true,
    browserNotificationsEnabled: false,
    tasks: true,
    assignments: true,
    habits: true,
    bibleReading: true,
    prayers: true,
    studyGoal: true,
    calendarEvents: true,
    habitReminderTime: "09:00",
    bibleReminderTime: "08:00",
    prayerReminderTime: "20:00",
  };
}

export function createDefaultLocalSettings(): LocalWorkspaceSettings {
  const now = new Date().toISOString();
  return {
    workspaceName: "Our Shared Planner",
    workspaceDescription:
      "Growing together in habits, faith, wellness, and everyday memories.",
    activeProfileId: "female",
    profiles: {
      female: {
        id: "female",
        displayName: "Female Partner",
        gender: "female",
        accentColor: "pink",
        updatedAt: now,
      },
      male: {
        id: "male",
        displayName: "Male Partner",
        gender: "male",
        accentColor: "blue",
        updatedAt: now,
      },
    },
    lastBackupAt: null,
    storageWarningThresholdPercent: 70,
    dailyFocusGoalMinutes: 120,
    notificationPreferences: createDefaultNotificationPreferences(),
    updatedAt: now,
  };
}

function getBrowserLocalStorage(): Storage | null {
  if (typeof globalThis === "undefined") return null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function emitSettingsChange(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(SETTINGS_CHANGE_EVENT));
  }
}

export function isValidLocalProfileId(value: unknown): value is LocalProfileId {
  return value === "male" || value === "female";
}

function normalizeProfile(
  raw: Partial<LocalProfile> | undefined,
  fallback: LocalProfile,
): LocalProfile {
  return {
    id: fallback.id,
    displayName:
      typeof raw?.displayName === "string" && raw.displayName.trim().length > 0
        ? raw.displayName.trim().slice(0, 60)
        : fallback.displayName,
    gender: fallback.gender,
    accentColor: fallback.accentColor,
    updatedAt:
      typeof raw?.updatedAt === "string" ? raw.updatedAt : fallback.updatedAt,
  };
}

export function normalizeLocalSettings(
  raw: unknown,
): LocalWorkspaceSettings {
  const defaults = createDefaultLocalSettings();
  if (!raw || typeof raw !== "object") {
    return defaults;
  }

  const record = raw as Partial<LocalWorkspaceSettings>;
  const activeProfileId = isValidLocalProfileId(record.activeProfileId)
    ? record.activeProfileId
    : defaults.activeProfileId;

  return {
    workspaceName:
      typeof record.workspaceName === "string" &&
      record.workspaceName.trim().length >= 2
        ? record.workspaceName.trim().slice(0, 100)
        : defaults.workspaceName,
    workspaceDescription:
      typeof record.workspaceDescription === "string"
        ? record.workspaceDescription.trim().slice(0, 500)
        : defaults.workspaceDescription,
    activeProfileId,
    profiles: {
      female: normalizeProfile(
        record.profiles?.female,
        defaults.profiles.female,
      ),
      male: normalizeProfile(record.profiles?.male, defaults.profiles.male),
    },
    lastBackupAt:
      typeof record.lastBackupAt === "string" ? record.lastBackupAt : null,
    storageWarningThresholdPercent:
      typeof record.storageWarningThresholdPercent === "number" &&
      record.storageWarningThresholdPercent >= 10 &&
      record.storageWarningThresholdPercent <= 95
        ? record.storageWarningThresholdPercent
        : defaults.storageWarningThresholdPercent,
    dailyFocusGoalMinutes:
      typeof record.dailyFocusGoalMinutes === "number" &&
      record.dailyFocusGoalMinutes >= 10 &&
      record.dailyFocusGoalMinutes <= 720
        ? Math.round(record.dailyFocusGoalMinutes)
        : defaults.dailyFocusGoalMinutes,
    notificationPreferences: {
      ...createDefaultNotificationPreferences(),
      ...(record.notificationPreferences ?? {}),
    },
    updatedAt:
      typeof record.updatedAt === "string"
        ? record.updatedAt
        : defaults.updatedAt,
  };
}

export function getLocalSettings(): LocalWorkspaceSettings {
  const storage = getBrowserLocalStorage();
  if (!storage) {
    return createDefaultLocalSettings();
  }

  try {
    const raw = storage.getItem(LOCAL_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return createDefaultLocalSettings();
    }
    return normalizeLocalSettings(JSON.parse(raw));
  } catch {
    return createDefaultLocalSettings();
  }
}

export function saveLocalSettings(
  settings: LocalWorkspaceSettings,
): LocalWorkspaceSettings {
  const normalized = normalizeLocalSettings({
    ...settings,
    updatedAt: new Date().toISOString(),
  });
  const storage = getBrowserLocalStorage();
  if (storage) {
    storage.setItem(LOCAL_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
    emitSettingsChange();
  }
  return normalized;
}

export function getActiveProfileId(): LocalProfileId {
  return getLocalSettings().activeProfileId;
}

export function setActiveLocalProfile(
  profileId: LocalProfileId,
): LocalWorkspaceSettings {
  const current = getLocalSettings();
  return saveLocalSettings({
    ...current,
    activeProfileId: profileId,
  });
}

export function setDailyFocusGoalMinutes(
  minutes: number,
): LocalWorkspaceSettings {
  const current = getLocalSettings();
  const safeMinutes = Math.min(720, Math.max(10, Math.round(minutes)));
  return saveLocalSettings({
    ...current,
    dailyFocusGoalMinutes: safeMinutes,
  });
}

export function updateNotificationPreferences(
  patch: Partial<NotificationPreferences>,
): LocalWorkspaceSettings {
  const current = getLocalSettings();
  return saveLocalSettings({
    ...current,
    notificationPreferences: {
      ...createDefaultNotificationPreferences(),
      ...(current.notificationPreferences ?? {}),
      ...patch,
    },
  });
}

export function updateLocalProfileName(
  profileId: LocalProfileId,
  displayName: string,
): LocalWorkspaceSettings {
  const cleanName = displayName.trim();
  if (cleanName.length < 1 || cleanName.length > 60) {
    throw new Error("Profile name must be between 1 and 60 characters.");
  }

  const current = getLocalSettings();
  const now = new Date().toISOString();
  return saveLocalSettings({
    ...current,
    profiles: {
      ...current.profiles,
      [profileId]: {
        ...current.profiles[profileId],
        displayName: cleanName,
        updatedAt: now,
      },
    },
  });
}

export function updateLocalWorkspaceMeta(
  workspaceName: string,
  workspaceDescription: string,
): LocalWorkspaceSettings {
  const cleanName = workspaceName.trim();
  if (cleanName.length < 2 || cleanName.length > 100) {
    throw new Error("Workspace name must be between 2 and 100 characters.");
  }

  const current = getLocalSettings();
  return saveLocalSettings({
    ...current,
    workspaceName: cleanName,
    workspaceDescription: workspaceDescription.trim().slice(0, 500),
  });
}

export function recordLastBackupTimestamp(
  isoDate = new Date().toISOString(),
): LocalWorkspaceSettings {
  const current = getLocalSettings();
  return saveLocalSettings({
    ...current,
    lastBackupAt: isoDate,
  });
}

export function resetLocalSettings(): LocalWorkspaceSettings {
  const storage = getBrowserLocalStorage();
  const defaults = createDefaultLocalSettings();
  if (storage) {
    storage.removeItem(LOCAL_SETTINGS_STORAGE_KEY);
    emitSettingsChange();
  }
  return defaults;
}

export function subscribeLocalSettings(callback: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === LOCAL_SETTINGS_STORAGE_KEY) {
      callback();
    }
  };

  window.addEventListener(SETTINGS_CHANGE_EVENT, callback);
  window.addEventListener("storage", handleStorage);
  return () => {
    window.removeEventListener(SETTINGS_CHANGE_EVENT, callback);
    window.removeEventListener("storage", handleStorage);
  };
}
