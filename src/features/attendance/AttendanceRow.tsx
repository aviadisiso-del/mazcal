import { useState } from "react";
import { MessageSquarePlus, X } from "lucide-react";

import { NoRoleChip, RoleChip } from "@/components/RoleChip";
import { cn } from "@/lib/cn";
import { sortRoles } from "@/domain/roles";
import {
  MISSING_FIELD_LABEL,
  STATUS_ORDER,
  STATUS_SHORT,
  labelOf,
  missingFields,
  withStatus,
  type AttendanceEntry,
  type AttendanceStatus,
  type PolicySettings,
} from "@/domain/attendance";
import type { PersonView } from "@/lib/data/queries";

import { STATUS_COLOR, STATUS_ICON, labelChipStyle } from "./statusStyle";

/** "לא נקבע" אינו כפתור בחירה אלא מצב ההתחלה; לניקוי יש כפתור נפרד. */
const CHOOSABLE_STATUSES = STATUS_ORDER.filter((status) => status !== "unset");

interface AttendanceRowProps {
  person: PersonView;
  entry: AttendanceEntry;
  policy: PolicySettings;
  onChange: (next: AttendanceEntry) => void;
  /** מודגש כשהגיעו אליו מתוך רשימת החסרים */
  highlighted?: boolean;
}

function ChoiceButton({
  active,
  onClick,
  children,
  color,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-medium",
        "transition-colors duration-150",
        active
          ? "border-transparent text-white"
          : "border-separator-strong text-content-2 hover:bg-surface-2",
      )}
      style={active ? { backgroundColor: color ?? "var(--accent)" } : undefined}
    >
      {children}
    </button>
  );
}

export function AttendanceRow({
  person,
  entry,
  policy,
  onChange,
  highlighted = false,
}: AttendanceRowProps) {
  const [showNote, setShowNote] = useState(Boolean(entry.notes));

  const roles = sortRoles(person.roles);
  const missing = missingFields(entry);
  const label = labelOf(entry, policy);

  const setStatus = (status: AttendanceStatus) => {
    onChange(withStatus(entry, status === entry.status && status !== "unset" ? "unset" : status));
  };

  return (
    <li
      id={`person-${person.id}`}
      className={cn(
        "flex flex-col gap-2.5 border-b border-separator px-3 py-3 last:border-b-0",
        "scroll-mt-24 transition-colors duration-500",
        highlighted && "bg-warning-soft",
      )}
    >
      <div className="flex items-start gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">
            <bdi>{person.name}</bdi>
          </span>
          <span className="mt-0.5 flex flex-wrap gap-1">
            {roles.length > 0 ? (
              roles.map((role) => <RoleChip key={role.key} role={role.key} />)
            ) : (
              <NoRoleChip />
            )}
          </span>
        </span>

        {label && missing.length === 0 && (
          <span
            className="shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold"
            style={labelChipStyle(label)}
          >
            {label}
          </span>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {CHOOSABLE_STATUSES.map((status) => {
          const Icon = STATUS_ICON[status];
          const active = entry.status === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatus(status)}
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border px-2.5",
                "text-xs font-medium whitespace-nowrap transition-colors duration-150",
                active
                  ? "border-transparent text-white"
                  : "border-separator-strong text-content-2 hover:bg-surface-2",
              )}
              style={active ? { backgroundColor: STATUS_COLOR[status] } : undefined}
            >
              <Icon size={14} aria-hidden />
              {STATUS_SHORT[status]}
            </button>
          );
        })}

        {entry.status !== "unset" && (
          <button
            type="button"
            onClick={() => onChange(withStatus(entry, "unset"))}
            aria-label={`ניקוי הסימון של ${person.name}`}
            title="ניקוי הסימון"
            className="grid min-h-11 w-11 place-items-center rounded-full border border-separator text-content-3 transition-colors duration-150 hover:bg-surface-2 hover:text-danger"
          >
            <X size={15} aria-hidden />
          </button>
        )}
      </div>

      {(entry.status === "late" ||
        entry.status === "early_leave" ||
        entry.status === "absent" ||
        entry.status === "no_answer") && (
        <div className="flex flex-wrap items-center gap-2 rounded-field bg-surface-2 px-2.5 py-2">
          {entry.status === "late" && (
            <label className="flex flex-1 items-center gap-2 text-sm text-content-2">
              <span className="shrink-0">דקות איחור</span>
              <input
                type="number"
                min={1}
                max={600}
                inputMode="numeric"
                value={entry.late_minutes ?? ""}
                placeholder="0"
                onChange={(event) =>
                  onChange({
                    ...entry,
                    late_minutes: event.target.value === "" ? null : Number(event.target.value),
                  })
                }
                className="ltr min-h-10 w-20 rounded-lg border border-separator-strong bg-bg-elevated px-2 py-1.5 text-center text-base tabular-nums"
              />
            </label>
          )}

          {entry.status === "early_leave" && (
            <label className="flex flex-1 items-center gap-2 text-sm text-content-2">
              <span className="shrink-0">שעת יציאה</span>
              <input
                type="time"
                value={(entry.leave_time ?? "").slice(0, 5)}
                onChange={(event) =>
                  onChange({ ...entry, leave_time: event.target.value || null })
                }
                className="ltr min-h-10 flex-1 rounded-lg border border-separator-strong bg-bg-elevated px-2 py-1.5 text-base tabular-nums"
              />
            </label>
          )}

          {entry.status === "no_answer" ? (
            <>
              <ChoiceButton
                active={entry.arrived === true}
                color={STATUS_COLOR.present}
                onClick={() => onChange({ ...entry, arrived: true })}
              >
                הגיע/ה בפועל
              </ChoiceButton>
              <ChoiceButton
                active={entry.arrived === false}
                color={STATUS_COLOR.absent}
                onClick={() => onChange({ ...entry, arrived: false })}
              >
                לא הגיע/ה
              </ChoiceButton>
            </>
          ) : (
            <>
              <ChoiceButton
                active={entry.justified === true}
                color={STATUS_COLOR.present}
                onClick={() => onChange({ ...entry, justified: true })}
              >
                מוצדק
              </ChoiceButton>
              <ChoiceButton
                active={entry.justified === false}
                color={STATUS_COLOR.absent}
                onClick={() => onChange({ ...entry, justified: false })}
              >
                לא מוצדק
              </ChoiceButton>
            </>
          )}

          {entry.status === "absent" && (
            <input
              type="text"
              value={entry.reason ?? ""}
              onChange={(event) => onChange({ ...entry, reason: event.target.value || null })}
              placeholder="סיבה (לא חובה)"
              className="min-w-0 flex-1 rounded-lg border border-separator-strong bg-bg-elevated px-2.5 py-1.5 text-xs"
            />
          )}
        </div>
      )}

      {missing.length > 0 && (
        <p className="text-xs font-medium text-danger">
          חסר: {missing.map((field) => MISSING_FIELD_LABEL[field]).join(", ")}
        </p>
      )}

      {showNote ? (
        <input
          type="text"
          value={entry.notes ?? ""}
          onChange={(event) => onChange({ ...entry, notes: event.target.value || null })}
          placeholder="הערה לאדם הזה"
          autoFocus={!entry.notes}
          className="w-full rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowNote(true)}
          className="inline-flex items-center gap-1 self-start text-xs text-content-3 transition-colors duration-150 hover:text-accent"
        >
          <MessageSquarePlus size={13} aria-hidden />
          הערה
        </button>
      )}
    </li>
  );
}
