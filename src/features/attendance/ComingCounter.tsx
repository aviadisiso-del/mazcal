import type { AttendanceStatus } from "@/domain/attendance";

interface ComingCounterProps {
  coming: number;
  total: number;
  counts: ReadonlyMap<AttendanceStatus, number>;
}

const SIZE = 84;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function ComingCounter({ coming, total }: ComingCounterProps) {
  const ratio = total > 0 ? Math.min(coming / total, 1) : 0;
  const offset = CIRCUMFERENCE * (1 - ratio);

  return (
    <div className="flex items-center gap-4 rounded-card border border-separator bg-surface px-4 py-3 shadow-card">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="-rotate-90">
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--surface-3)"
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
            style={{ transition: "stroke-dashoffset 600ms cubic-bezier(0.32,0.72,0,1)" }}
          />
        </svg>
        <span className="absolute inset-0 grid place-items-center text-2xl font-bold tabular-nums">
          {coming}
        </span>
      </div>
      <div className="min-w-0">
        <p className="font-bold">אישורי הגעה</p>
        <p className="text-sm text-content-2">
          מגיעים <span className="tabular-nums">{coming}</span> מתוך{" "}
          <span className="tabular-nums">{total}</span>
        </p>
      </div>
    </div>
  );
}
