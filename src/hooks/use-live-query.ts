"use client";

import { liveQuery } from "dexie";
import { useEffect, useState } from "react";

export interface LiveQueryState<T> {
  data: T;
  isLoading: boolean;
  error: string | null;
}

/**
 * Subscribes reactively to a Dexie `liveQuery` in React components so IndexedDB
 * mutations update the UI without requiring a manual browser refresh.
 */
export function useLiveQuery<T>(
  querier: () => Promise<T> | T,
  deps: readonly unknown[],
  initialData: T,
): LiveQueryState<T> {
  const [state, setState] = useState<LiveQueryState<T>>({
    data: initialData,
    isLoading: true,
    error: null,
  });

  useEffect(() => {
    let active = true;

    const subscription = liveQuery(querier).subscribe({
      next(value) {
        if (!active) return;
        setState({ data: value, isLoading: false, error: null });
      },
      error(err) {
        if (!active) return;
        setState((prev) => ({
          data: prev.data,
          isLoading: false,
          error:
            err instanceof Error
              ? err.message
              : "Failed to read local IndexedDB records.",
        }));
      },
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return state;
}
