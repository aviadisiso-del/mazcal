import { AlertTriangle, Check, CloudOff, RefreshCw } from "lucide-react";

import { cn } from "@/lib/cn";
import { useSyncStatus } from "@/lib/sync/SyncProvider";
import { sync } from "@/lib/sync/engine";

interface Appearance {
  icon: typeof Check;
  text: string;
  className: string;
  spin?: boolean;
}

function describe(
  state: ReturnType<typeof useSyncStatus>["state"],
  pending: number,
  failed: number,
): Appearance {
  if (failed > 0) {
    return {
      icon: AlertTriangle,
      text: `${failed} שינויים לא נשמרו`,
      className: "bg-danger-soft text-danger",
    };
  }
  switch (state) {
    case "offline":
      return {
        icon: CloudOff,
        text: pending > 0 ? `${pending} ממתינים לרשת` : "לא מחובר",
        className: "bg-warning-soft text-warning",
      };
    case "syncing":
    case "starting":
      return {
        icon: RefreshCw,
        text: "מסנכרן",
        className: "bg-surface-2 text-content-2",
        spin: true,
      };
    case "error":
      return {
        icon: AlertTriangle,
        text: "תקלת סנכרון",
        className: "bg-danger-soft text-danger",
      };
    default:
      return {
        icon: Check,
        text: pending > 0 ? `${pending} ממתינים` : "מסונכרן",
        className: "bg-success-soft text-success",
      };
  }
}

/** מצב הסנכרון מול הענן, כולל כמה שינויים עוד לא עלו. */
export function SyncStatus({ className }: { className?: string }) {
  const status = useSyncStatus();
  const { icon: Icon, text, className: tone, spin } = describe(
    status.state,
    status.pending,
    status.failed,
  );

  const title =
    status.error ??
    (status.lastSyncedAt
      ? `סונכרן לאחרונה ב-${new Date(status.lastSyncedAt).toLocaleTimeString("he-IL", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      : undefined);

  return (
    <button
      type="button"
      onClick={() => void sync.sync()}
      title={title}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        "transition-opacity duration-150 hover:opacity-80",
        tone,
        className,
      )}
      aria-live="polite"
    >
      <Icon size={14} className={spin ? "animate-spin" : undefined} aria-hidden />
      {text}
    </button>
  );
}
