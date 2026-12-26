import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, Pin } from "lucide-react";

import { formatDate } from "@/domain/dates";
import { useOpenMeetings, type OpenMeetingView } from "@/lib/data/history";

const DAY_MS = 24 * 60 * 60 * 1000;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function isOverdue(meeting: OpenMeetingView, now: number): boolean {
  return now - new Date(meeting.created_at).getTime() > DAY_MS;
}

function notifyOncePerDay(meetings: OpenMeetingView[]): void {
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const today = todayKey();
  for (const meeting of meetings) {
    const key = `mazcal:reminded:${meeting.id}`;
    try {
      if (localStorage.getItem(key) === today) continue;
      localStorage.setItem(key, today);
    } catch {
      continue;
    }
    new Notification("תזכורת: נוכחות פתוחה", {
      body: `${meeting.name} (${meeting.groupName}, ${formatDate(meeting.date)}) עדיין לא הושלמה, חסרים ${meeting.missing}.`,
      tag: `mazcal-meeting-${meeting.id}`,
      lang: "he",
      dir: "rtl",
    });
  }
}

/** פס בראש כל עמוד לישיבות ששמורות בצד, ותזכורת יומית למי שפתוחה יותר מיום. */
export function OpenMeetingsReminder() {
  const open = useOpenMeetings();
  const [now, setNow] = useState(() => Date.now());
  const [permission, setPermission] = useState(() =>
    typeof Notification === "undefined" ? "unsupported" : Notification.permission,
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const overdue = (open ?? []).filter((m) => isOverdue(m, now));
  const overdueKey = overdue.map((m) => m.id).join(",");

  useEffect(() => {
    if (overdue.length > 0) notifyOncePerDay(overdue);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overdueKey, now, permission]);

  if (!open || open.length === 0) return null;

  const askPermission = async () => {
    if (typeof Notification === "undefined") return;
    setPermission(await Notification.requestPermission());
  };

  return (
    <div className="mb-4 rounded-card border border-accent/30 bg-accent-soft px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Pin size={16} className="shrink-0 text-accent" aria-hidden />
        <span className="font-semibold">נוכחות פתוחה להשלמה:</span>
        {open.map((meeting) => (
          <Link
            key={meeting.id}
            to={`/history/${meeting.groupKey}`}
            className={`rounded-full bg-surface px-2.5 py-0.5 font-medium hover:underline ${isOverdue(meeting, now) ? "text-danger" : ""}`}
          >
            {meeting.groupName} · {formatDate(meeting.date)} · חסרים {meeting.missing}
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
