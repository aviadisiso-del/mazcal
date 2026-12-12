import { useRef, useState } from "react";
import { Clock, MessageSquarePlus, X } from "lucide-react";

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

import { STATUS_COLOR, STATUS_ICON, STATUS_TEXT, labelChipStyle } from "./statusStyle";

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
        "press inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-xs font-semibold",
        active
          ? "border-transparent"
          : "border-separator-strong text-content-2 hover:bg-surface-2",
      )}
      style={
        active
          ? { backgroundColor: color ?? "var(--accent)", color: "var(--on-accent)" }
          : undefined
      }
    >
      {children}
    </button>
  );
}

function TimePickerField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <button
      type="button"
      onClick={() => ref.current?.showPicker?.()}
      className="relative flex flex-1 items-center gap-2 rounded-lg border border-separator-strong bg-bg-elevated px-3 py-2 text-sm transition-colors hover:border-accent hover:bg-surface-2"
    >
      <Clock size={16} className="shrink-0 text-content-3" aria-hidden />
      <span className="text-content-2">{label}</span>
      <span className={`ms-auto tabular-nums ${value ? "text-content font-medium" : "text-content-3"}`}>
        {value?.slice(0, 5) ?? "——:——"}
      </span>
      <input
        ref={ref}
        type="time"
        value={(value ?? "").slice(0, 5)}
        onChange={(e) => onChange(e.target.value || null)}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        aria-label={label}
      />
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
                "press inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-full border px-2.5",
                "text-xs font-semibold whitespace-nowrap",
                active
                  ? "border-transparent"
                  : "border-separator-strong text-content-2 hover:bg-surface-2",
              )}
              style={
                active
                  ? { backgroundColor: STATUS_COLOR[status], color: STATUS_TEXT[status] }
                  : undefined
              }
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
            className="press grid min-h-11 w-11 place-items-center rounded-full border border-separator text-content-3 hover:bg-surface-2 hover:text-danger"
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
            <label className="flex flex-1 items-center gap-2 rounded-lg border border-separator-strong bg-bg-elevated px-3 py-2 text-sm">
              <Clock size={16} className="shrink-0 text-content-3" aria-hidden />
              <span className="text-content-2">דקות איחור</span>
              <input
                type="number"
                min={1}
                inputMode="numeric"
                dir="ltr"
                value={entry.late_minutes ?? ""}
                onChange={(e) => {
                  const minutes = parseInt(e.target.value, 10);
                  onChange({ ...entry, late_minutes: Number.isFinite(minutes) && minutes > 0 ? minutes : null });
                }}
                className="ms-auto w-20 bg-transparent text-end tabular-nums font-medium text-content outline-none"
                aria-label="דקות איחור"
              />
            </label>
          )}

          {entry.status === "early_leave" && (
            <TimePickerField
              label="שעת יציאה"
              value={entry.leave_time ?? null}
              onChange={(val) => onChange({ ...entry, leave_time: val })}
            />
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
