import { useSyncExternalStore } from "react";

/**
 * מזהה הקבוצה האחרונה שנפתחה למסך נוכחות. נשמר ב-localStorage כדי
 * שישרוד רענון, ועם סאב של useSyncExternalStore כדי שהעדכון יגיע
 * לכל ה-React מיד, לא רק אחרי reload.
 */
const KEY = "mazcal:lastGroupId";
const listeners = new Set<() => void>();

function readFromStorage(): string | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function setLastGroupId(id: string): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    /* localStorage חסום — לא קריטי */
  }
  for (const listener of listeners) listener();
}

export function useLastGroupId(): string | null {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    readFromStorage,
    () => null,
  );
}
