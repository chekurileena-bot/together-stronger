"use client";

import { useEffect, useSyncExternalStore } from "react";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "together-stronger:theme:v1";
const THEME_EVENT = "ts-theme-change";

function readTheme(): ThemeMode {
  if (typeof window === "undefined") return "light";
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark"
      ? "dark"
      : "light";
  } catch {
    return "light";
  }
}

function subscribeTheme(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === THEME_STORAGE_KEY) callback();
  };
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function setThemeMode(next: ThemeMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // Ignore storage restriction errors
  }
  document.documentElement.classList.toggle("dark", next === "dark");
  window.dispatchEvent(new CustomEvent(THEME_EVENT));
}

export function useThemeMode(): {
  theme: ThemeMode;
  toggleTheme: () => void;
} {
  const theme = useSyncExternalStore<ThemeMode>(
    subscribeTheme,
    readTheme,
    () => "light",
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return {
    theme,
    toggleTheme: () => setThemeMode(theme === "dark" ? "light" : "dark"),
  };
}
