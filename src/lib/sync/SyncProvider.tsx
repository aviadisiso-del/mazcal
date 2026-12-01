import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import { useAuth } from "@/lib/auth";

import { sync, type SyncStatus } from "./engine";

/**
 * מחבר את מנוע הסנכרון למשתמש המחובר: מתחיל כשנכנסים,
 * ומוחק את העותק המקומי כשיוצאים.
 */
export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      // stop without wiping — a token refresh temporarily sets userId null and
      // wiping here would erase all locally-saved data before Supabase confirms it.
      // Explicit sign-out calls sync.reset() via auth.signOut().
      void sync.stop();
      return;
    }
    void sync.start(userId);
    return () => {
      void sync.stop();
    };
  }, [userId]);

  // סנכרון נוסף כשחוזרים לאפליקציה אחרי שהייתה ברקע
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void sync.sync();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  return <>{children}</>;
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(sync.subscribe, sync.getStatus, sync.getStatus);
}
