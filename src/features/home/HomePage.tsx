import { Link } from "react-router";
import { ChevronLeft, Users } from "lucide-react";

import { useGroups } from "@/lib/data/queries";
import { useLatestMeeting } from "@/lib/data/history";
import { formatDate } from "@/domain/report";
import { Page } from "@/components/ui/Page";
import { CardTitle } from "@/components/ui/Card";

/**
 * אלמנט החתימה של העיצוב: המספר הגדול מהווה את עיקר הכרטיס.
 * הטבעת מסביב — תומכת, לא גיבורה. הצבע של הטבעת מרגיש כמו טביעה
 * של דיו על נייר, לא כמו אלמנט UI.
 */
const SIZE = 132;
const STROKE = 10;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function HeroRing({ coming, total }: { coming: number; total: number }) {
  const ratio = total > 0 ? Math.min(coming / total, 1) : 0;
  const offset = CIRCUMFERENCE * (1 - ratio);
  return (
    <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="-rotate-90">
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--surface-2)"
          strokeWidth={STROKE}
        />
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={RADIUS}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.32,0.72,0,1)" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center">
        <span className="text-[2.5rem] font-extrabold leading-none tabular-nums tracking-tight text-content">
          {coming}
        </span>
      </span>
    </div>
  );
}

export function HomePage() {
  const groups = useGroups();
  const latest = useLatestMeeting();

  return (
    <Page title="בית" description="סקירה מהירה של המועצה">
      {/* ישיבה אחרונה — אלמנט חתימה: מספר ה"מגיעים" הוא הגיבור */}
      <section className="flex flex-col gap-3">
        <CardTitle>ישיבה אחרונה</CardTitle>
        {latest === undefined ? null : latest === null ? (
          <p className="text-sm text-content-3 px-1">עוד לא נשמרה ישיבה.</p>
        ) : (
          <Link
            to={`/history/${latest.id}`}
            className="group relative flex items-center gap-5 overflow-hidden rounded-card border border-separator bg-bg-elevated px-5 py-5 shadow-card transition-colors duration-150 hover:border-separator-strong"
          >
            <HeroRing coming={latest.comingCount} total={latest.totalCount} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xl font-bold leading-tight text-content">{latest.name}</p>
              <p className="mt-1 text-sm text-content-2">
                {latest.groupName} · {formatDate(latest.date)}
              </p>
              <p className="mt-3 text-sm text-content-3 tabular-nums">
                מגיעים <span className="font-semibold text-content-2">{latest.comingCount}</span> מתוך{" "}
                <span className="font-semibold text-content-2">{latest.totalCount}</span>
              </p>
            </div>
            <ChevronLeft
              size={18}
              className="shrink-0 text-content-3 transition-transform duration-200 group-hover:-translate-x-0.5"
              aria-hidden
            />
          </Link>
        )}
      </section>

      {/* קבוצות — רשימת גישה מהירה */}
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
                  className="group flex items-center justify-between gap-3 rounded-card border border-separator bg-bg-elevated px-4 py-3.5 shadow-card transition-colors duration-150 hover:border-separator-strong"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                      <Users size={18} aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-content">{group.name}</span>
                      <span className="block text-xs text-content-3 tabular-nums">
                        {group.memberCount} חברים
                      </span>
                    </span>
                  </span>
                  <ChevronLeft
                    size={18}
                    className="shrink-0 text-content-3 transition-transform duration-200 group-hover:-translate-x-0.5"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Page>
  );
}
