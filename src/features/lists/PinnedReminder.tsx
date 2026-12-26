import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, Pin } from "lucide-react";

import { usePinnedChecklists, type PinnedChecklistView } from "@/lib/data/checklists";

const DAY_MS = 24 * 60 * 60 * 1000;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function isOverdue(list: PinnedChecklistView, now: number): boolean {
  return list.pinnedAt !== null && now - list.pinnedAt.getTime() > DAY_MS;
}

function notifyOncePerDay(lists: PinnedChecklistView[]): void {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const today = todayKey();
  for (const list of lists) {
    const key = `mazcal:reminded:${list.id}`;
    try {
      if (localStorage.getItem(key) === today) continue;
      localStorage.setItem(key, today);
    } catch {
      continue;
    }
    const left = list.totalCount - list.checkedCount;
    new Notification("תזכורת: רשימה פתוחה", {
      body: `"${list.name}" (${list.groupName}) עדיין לא הושלמה, נשארו ${left}.`,
      tag: `mazcal-list-${list.id}`,
      lang: "he",
      dir: "rtl",
    });
  }
}

/** פס בראש כל עמוד לרשימות מוצמדות שלא הושלמו, ותזכורת יומית למי שמוצמדת יותר מיום. */
export function PinnedReminder() {
  const pinned = usePinnedChecklists();
  const [now, setNow] = useState(() => Date.now());
  const [permission, setPermission] = useState(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const overdue = (pinned ?? []).filter((l) => isOverdue(l, now));

  useEffect(() => {
    if (overdue.length > 0) notifyOncePerDay(overdue);
  }, [overdue.map((l) => l.id).join(","), now, permission]);

  if (!pinned || pinned.length === 0) return null;

  const askPermission = async () => {
    if (typeof Notification === "undefined") return;
    setPermission(await Notification.requestPermission());
  };

  return (
    <div className="mb-4 rounded-card border border-accent/30 bg-accent-soft px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Pin size={16} className="shrink-0 text-accent" aria-hidden />
        <span className="font-semibold">רשימות פתוחות:</span>
        {pinned.map((list) => (
          <Link
            key={list.id}
            to={`/lists/${list.groupKey}`}
            className={`rounded-full bg-surface px-2.5 py-0.5 font-medium hover:underline ${isOverdue(list, now) ? "text-danger" : ""}`}
          >
            {list.name} · {list.checkedCount}/{list.totalCount}
          </Link>
        ))}
        {permission === "default" && (
          <button
            type="button"
            onClick={() => void askPermission()}
            className="ms-auto inline-flex items-center gap-1 font-semibold text-accent hover:underline"
          >
            <Bell size={14} aria-hidden />
            הפעל תזכורות
          </button>
        )}
      </div>
    </div>
  );
}
