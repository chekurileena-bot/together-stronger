"use client";

import { useSyncExternalStore } from "react";
import {
  createDefaultLocalSettings,
  getLocalSettings,
  LOCAL_SETTINGS_STORAGE_KEY,
  subscribeLocalSettings,
} from "@/lib/storage/local-storage";
import type { LocalWorkspaceSettings } from "@/lib/storage/storage-types";

const SERVER_SNAPSHOT: LocalWorkspaceSettings = createDefaultLocalSettings();

let cachedRaw: string | null | undefined;
let cachedSnapshot: LocalWorkspaceSettings = SERVER_SNAPSHOT;

function getClientSnapshot(): LocalWorkspaceSettings {
  try {
    const raw = window.localStorage.getItem(LOCAL_SETTINGS_STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedSnapshot;
    }
    cachedRaw = raw;
    cachedSnapshot = getLocalSettings();
    return cachedSnapshot;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

function getServerSnapshot(): LocalWorkspaceSettings {
  return SERVER_SNAPSHOT;
}

/**
 * Subscribes to the local two-profile workspace settings stored in `localStorage`.
 */
export function useLocalSettings(): LocalWorkspaceSettings {
  return useSyncExternalStore(
    subscribeLocalSettings,
    getClientSnapshot,
    getServerSnapshot,
  );
}
