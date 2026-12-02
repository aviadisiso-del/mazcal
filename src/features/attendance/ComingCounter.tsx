import type { AttendanceStatus } from "@/domain/attendance";
import { STATUS_COLOR } from "./statusStyle";

/** הסטטוסים שמצוירים בטבעת, בסדר העוגה, בלי "unset" */
const RING_ORDER: readonly AttendanceStatus[] = [
  "present",
  "late",
  "early_leave",
  "uncertain",
  "absent",
  "no_answer",
];

interface ComingCounterProps {
  coming: number;
  total: number;
  counts: ReadonlyMap<AttendanceStatus, number>;
}

const SIZE = 84;
const STROKE = 8;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const GAP = 2; // פיקסלים בין קשתות

export function ComingCounter({ coming, total, counts }: ComingCounterProps) {
  /** סגמנטים: כל סטטוס שיש לו count > 0 */
  const segments = RING_ORDER.flatMap((status) => {
    const count = counts.get(status) ?? 0;
    if (count === 0 || total === 0) return [];
    return [{ status, count }];
  });

  /** מחשב את המיקום של כל קשת בטבעת */
  let offsetSoFar = 0;
  const arcs = segments.map(({ status, count }) => {
    const fraction = count / total;
    const arcLen = Math.max(0, CIRCUMFERENCE * fraction - GAP);
    const dashOffset = CIRCUMFERENCE - arcLen;
    // rotate-90 כבר מוחל על ה-svg, אז כל קשת מתחילה מה-offset הצבור
    const rotateExtra = (offsetSoFar / CIRCUMFERENCE) * 360;
    offsetSoFar += CIRCUMFERENCE * fraction;
    return { status, arcLen, dashOffset, rotateExtra };
  });

  return (
    <div className="flex items-center gap-4 rounded-card border border-separator bg-surface px-4 py-3 shadow-card">
      <div className="relative shrink-0" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden className="-rotate-90">
          {/* טבעת רקע */}
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="var(--surface-3)"
            strokeWidth={STROKE}
          />
          {/* קשתות לפי סטטוס */}
          {arcs.map(({ status, arcLen, dashOffset, rotateExtra }) => (
            <circle
              key={status}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              stroke={STATUS_COLOR[status]}
              strokeWidth={STROKE}
              strokeLinecap="butt"
              strokeDasharray={`${arcLen} ${CIRCUMFERENCE}`}
              strokeDashoffset={dashOffset}
              style={{
                transform: `rotate(${rotateExtra}deg)`,
                transformOrigin: `${SIZE / 2}px ${SIZE / 2}px`,
                transition: "stroke-dasharray 600ms cubic-bezier(0.32,0.72,0,1)",
              }}
            />
          ))}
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
