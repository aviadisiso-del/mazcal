import { useState } from "react";
import { Pencil, Trash2, Download } from "lucide-react";

import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { useConfirm } from "@/components/ui/Confirm";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/domain/dates";
import {
  labelOf,
  entryFromLabel,
  EXCEL_LABELS,
  LABEL_COLORS,
  DEFAULT_POLICY,
  type AttendanceEntry,
  type ExcelLabel,
  type PolicySettings,
  countComing,
} from "@/domain/attendance";
import {
  useMeetingAttendance,
  useHistoryActions,
  useMissingMembers,
  type AttendanceView,
} from "@/lib/data/history";
import { useSettings } from "@/lib/data/queries";
import { labelChipStyle } from "@/features/attendance/statusStyle";
import type { MeetingRow } from "@/lib/supabase/database.types";

import { EditMeetingDialog } from "./EditMeetingDialog";

interface MeetingDetailProps {
  meeting: MeetingRow;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}

function entryFromAttendance(a: AttendanceView): AttendanceEntry {
  return {
    status: a.status,
    justified: a.justified,
    late_minutes: a.late_minutes,
    leave_time: a.leave_time,
    arrived: a.arrived,
    reason: a.reason,
    notes: a.notes,
    source_label: a.source_label,
  };
}

function StatusChip({ entry, policy }: { entry: AttendanceEntry; policy: PolicySettings }) {
  const label = entry.source_label || labelOf(entry, policy);
  if (!label) return <span className="text-xs text-content-3">לא נקבע</span>;
  const style = (LABEL_COLORS as Record<string, { fill: string; text: string }>)[label];
  if (!style) return <span className="text-xs">{label}</span>;
  return (
    <span
      className="rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold"
      style={labelChipStyle(label as ExcelLabel)}
    >
      {label}
    </span>
  );
}

function LabelPicker({ value, onPick }: { value: string; onPick: (label: string) => void }) {
  return (
    <select
      aria-label="שינוי סטטוס"
      value={value}
      onChange={(e) => e.target.value && onPick(e.target.value)}
      className="max-w-28 shrink-0 rounded-field border border-separator-strong bg-bg-elevated px-1.5 py-1 text-xs"
    >
      <option value="">שינוי…</option>
      {EXCEL_LABELS.map((l) => (
        <option key={l} value={l}>
          {l}
        </option>
      ))}
    </select>
  );
}

function DetailLine({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <span className="text-xs text-content-3">
      {label}: {value}
    </span>
  );
}

export function MeetingDetail({ meeting, open, onOpenChange, onDeleted }: MeetingDetailProps) {
  const attendance = useMeetingAttendance(open ? meeting.id : undefined);
  const settings = useSettings();
  const actions = useHistoryActions();
  const confirm = useConfirm();
  const toast = useToast();
  const [editOpen, setEditOpen] = useState(false);

  const policy: PolicySettings = settings
    ? { late_threshold_minutes: settings.late_threshold_minutes, late_over_threshold_mode: settings.late_over_threshold_mode }
    : DEFAULT_POLICY;

  const missing = useMissingMembers(open ? meeting : undefined);

  const pick = async (personId: string, label: string) => {
    const entry = entryFromLabel(label);
    if (!entry) return;
    await actions.setMeetingEntry(meeting.id, personId, entry);
    toast({ message: "הנוכחות עודכנה", tone: "success" });
  };

  const entries = (attendance ?? []).map((a) => entryFromAttendance(a));
  const coming = countComing(entries);
  const total = entries.length;

  const handleDelete = async () => {
    const ok = await confirm({
      title: "מחיקת ישיבה",
      message: `האם למחוק את "${meeting.name}" מתאריך ${formatDate(meeting.date)}? אפשר לשחזר אותה אחר כך.`,
      confirmLabel: "מחק",
      destructive: true,
    });
    if (!ok) return;
    await actions.deleteMeeting(meeting.id);
    toast({ message: "הישיבה נמחקה. אפשר לשחזר אותה.", tone: "success" });
    onOpenChange(false);
    onDeleted();
  };

  const handleExport = async () => {
    const [{ exportHistoryToExcel, downloadBlob }, { db }] = await Promise.all([
      import("@/domain/excel-export"),
      import("@/lib/db/local"),
    ]);
    const [allPeople, roleRows] = await Promise.all([db.people.toArray(), db.person_roles.toArray()]);
    const rolesByPerson = new Map<string, string[]>();
    for (const r of roleRows) {
      if (r.deleted_at) continue;
      const list = rolesByPerson.get(r.person_id);
      if (list) list.push(r.role);
      else rolesByPerson.set(r.person_id, [r.role]);
    }
    const attended = new Set((attendance ?? []).map((a) => a.person_id));
    const activePeople = allPeople
      .filter((p) => !p.deleted_at || attended.has(p.id))
      .map((p) => ({ ...p, roles: rolesByPerson.get(p.id) ?? [] }));

    const blob = await exportHistoryToExcel({
      groupName: meeting.name,
      meetings: [{
        meeting,
        attendance: (attendance ?? []).map((a) => ({
          personId: a.person_id,
          entry: entryFromAttendance(a),
        })),
      }],
      people: activePeople,
      policy,
    });
    downloadBlob(blob, `${meeting.name} - ${formatDate(meeting.date)}.xlsx`);
    toast({ message: "הקובץ ירד", tone: "success" });
  };

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={meeting.name}
        description={`${formatDate(meeting.date)} · מגיעים ${coming} מתוך ${total}`}
        footer={
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditOpen(true)}>
                <Pencil size={14} aria-hidden />
                עריכה
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void handleDelete()}>
                <Trash2 size={14} aria-hidden />
                מחיקה
              </Button>
            </div>
            <Button size="sm" variant="secondary" onClick={() => void handleExport()}>
              <Download size={14} aria-hidden />
              ייצוא
            </Button>
          </div>
        }
      >
        {meeting.notes && (
          <p className="mb-3 rounded-field bg-surface-2 px-3 py-2 text-sm text-content-2">
            {meeting.notes}
          </p>
        )}

        {!attendance ? (
          <p className="text-sm text-content-3">טוען…</p>
        ) : attendance.length === 0 ? (
          <p className="text-sm text-content-3">אין רשומות נוכחות.</p>
        ) : (
          <ul className="divide-y divide-separator">
            {attendance.map((a) => {
              const entry = entryFromAttendance(a);
              return (
                <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${a.personDeleted ? "text-content-3 line-through" : ""}`}>
                      <bdi>{a.personName}</bdi>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <DetailLine label="דקות" value={a.late_minutes} />
                      <DetailLine label="שעה" value={a.leave_time} />
                      <DetailLine label="סיבה" value={a.reason} />
                      {a.notes && <DetailLine label="הערה" value={a.notes} />}
                    </div>
                  </div>
                  <StatusChip entry={entry} policy={policy} />
                  <LabelPicker
                    value={entry.source_label || labelOf(entry, policy)}
                    onPick={(label) => void pick(a.person_id, label)}
                  />
                </li>
              );
            })}
          </ul>
        )}

        {missing && missing.length > 0 && (
          <div className="mt-4">
            <p className="mb-1 text-sm font-semibold text-content-2">
              חסרים בישיבה ({missing.length})
            </p>
            <ul className="divide-y divide-separator">
              {missing.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">
                    <bdi>{p.name}</bdi>
                  </span>
                  <span className="text-xs text-content-3">אין רשומה</span>
                  <LabelPicker value="" onPick={(label) => void pick(p.id, label)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>

      <EditMeetingDialog
        meeting={meeting}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </>
  );
}
