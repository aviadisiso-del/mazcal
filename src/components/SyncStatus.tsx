import { useState } from "react";
import { AlertTriangle, Check, CloudOff, RefreshCw, X } from "lucide-react";

import { cn } from "@/lib/cn";
import { useSyncStatus } from "@/lib/sync/SyncProvider";
import { sync } from "@/lib/sync/engine";
import type { OutboxEntry } from "@/lib/db/local";

const TABLE_LABEL: Record<string, string> = {
  attendance: "נוכחות",
  meetings: "ישיבות",
  people: "אנשים",
  groups: "קבוצות",
  group_members: "חברות בקבוצה",
  person_roles: "תפקידים",
  settings: "הגדרות",
  policy_rules: "כללי תקנון",
  policy_alerts_handled: "התראות",
  checklists: "רשימות",
  checklist_items: "פריטי רשימה",
  drafts: "טיוטות",
  draft_attendance: "טיוטת נוכחות",
};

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
  const [panelOpen, setPanelOpen] = useState(false);
  const [entries, setEntries] = useState<OutboxEntry[]>([]);
  const [acting, setActing] = useState(false);

  const title =
    status.error ??
    (status.lastSyncedAt
      ? `סונכרן לאחרונה ב-${new Date(status.lastSyncedAt).toLocaleTimeString("he-IL", {
          hour: "2-digit",
          minute: "2-digit",
        })}`
      : undefined);

  const handleBadgeClick = async () => {
    if (status.failed > 0) {
      const failed = await sync.failedEntries();
      setEntries(failed);
      setPanelOpen((v) => !v);
    } else {
      void sync.sync();
    }
  };

  const handleRetry = async () => {
    setActing(true);
    try {
      await sync.retryFailed();
      setPanelOpen(false);
    } finally {
      setActing(false);
    }
  };

  const handleDiscard = async () => {
    setActing(true);
    try {
      await sync.discardFailed();
      setPanelOpen(false);
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void handleBadgeClick()}
        title={title}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
          "transition-[opacity,background-color,color] duration-300 hover:opacity-80",
          status.pending > 0 && status.state === "syncing" &&
            "motion-safe:animate-[mazcal-pulse-soft_1.5s_ease-in-out_infinite]",
          tone,
          className,
        )}
        aria-live="polite"
      >
        <Icon size={14} className={spin ? "animate-spin" : undefined} aria-hidden />
        {text}
      </button>

      {panelOpen && status.failed > 0 && (
        <div
          className="absolute start-0 top-full z-50 mt-1 w-72 rounded-card border border-separator bg-surface shadow-card"
          dir="rtl"
        >
          <div className="flex items-center justify-between border-b border-separator px-3 py-2">
            <span className="text-sm font-medium text-danger">שינויים שלא נשמרו</span>
            <button
              type="button"
              onClick={() => setPanelOpen(false)}
              className="text-content-3 hover:text-content"
            >
              <X size={14} />
            </button>
          </div>
          <ul className="max-h-48 overflow-y-auto divide-y divide-separator">
            {entries.map((e) => (
              <li key={e.seq} className="px-3 py-2 text-xs">
                <div className="font-medium">{TABLE_LABEL[e.table] ?? e.table}</div>
                {e.lastError && (
                  <div className="mt-0.5 text-danger line-clamp-2">{e.lastError}</div>
                )}
              </li>
            ))}
          </ul>
          <div className="flex gap-2 border-t border-separator px-3 py-2">
            <button
              type="button"
              onClick={() => void handleRetry()}
              disabled={acting}
              className="flex-1 rounded-full bg-accent px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
            >
              נסה שנית
            </button>
            <button
              type="button"
              onClick={() => void handleDiscard()}
              disabled={acting}
              className="flex-1 rounded-full bg-surface-2 px-3 py-1 text-xs font-medium text-content-2 disabled:opacity-50"
            >
              הסר כישלונות
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
