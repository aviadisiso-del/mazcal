import { Link } from "react-router";
import { ChevronLeft, Users } from "lucide-react";

import { useGroups } from "@/lib/data/queries";
import { useLatestMeeting } from "@/lib/data/history";
import { formatDate } from "@/domain/report";
import { Page } from "@/components/ui/Page";
import { CardTitle } from "@/components/ui/Card";

const SIZE = 72;
const STROKE = 7;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function MiniRing({ coming, total }: { coming: number; total: number }) {
  const ratio = total > 0 ? Math.min(coming / total, 1) : 0;
  const offset = CIRCUMFERENCE * (1 - ratio);
  return (
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="-rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none" stroke="var(--surface-3)" strokeWidth={STROKE} />
        <circle
          cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} fill="none"
          stroke="var(--accent)" strokeWidth={STROKE} strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE} strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.32,0.72,0,1)" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xl font-bold tabular-nums">{coming}</span>
    </div>
  );
}

export function HomePage() {
  const groups = useGroups();
  const latest = useLatestMeeting();

  return (
    <Page title="בית" description="סקירה מהירה של המועצה">
      {/* ישיבה אחרונה */}
      <section className="flex flex-col gap-3">
        <CardTitle>ישיבה אחרונה</CardTitle>
        {latest === undefined ? null : latest === null ? (
          <p className="text-sm text-content-3 px-1">עוד לא נשמרה ישיבה.</p>
        ) : (
          <Link
            to={`/history/${latest.id}`}
            className="flex items-center gap-4 rounded-card border border-separator bg-surface px-4 py-3.5 shadow-card transition-colors duration-150 hover:bg-surface-2"
          >
            <MiniRing coming={latest.comingCount} total={latest.totalCount} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{latest.name}</p>
              <p className="text-sm text-content-2">
                {latest.groupName} · {formatDate(latest.date)}
              </p>
              <p className="text-sm text-content-3">
                מגיעים {latest.comingCount} מתוך {latest.totalCount}
              </p>
            </div>
            <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
          </Link>
        )}
      </section>

      {/* קבוצות */}
      <section className="flex flex-col gap-3">
        <CardTitle>הקבוצות</CardTitle>
        {groups === undefined ? null : groups.length === 0 ? (
          <p className="text-sm text-content-3 px-1">אין קבוצות עדיין.</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => (
              <li key={group.id}>
                <Link
                  to={`/attendance/${group.system_key ?? group.id}`}
                  className="flex items-center justify-between gap-3 rounded-card border border-separator bg-surface px-4 py-3.5 shadow-card transition-colors duration-150 hover:bg-surface-2"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Users size={18} className="shrink-0 text-content-3" aria-hidden />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{group.name}</span>
                      <span className="block text-xs text-content-3 tabular-nums">{group.memberCount} חברים</span>
                    </span>
                  </span>
                  <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
