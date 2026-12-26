import { useMemo, useState } from "react";
import { CheckCheck, FileText, Save, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { useConfirm } from "@/components/ui/Confirm";
import { cn } from "@/lib/cn";
import { todayIso } from "@/domain/dates";
import { ComingCounter } from "./ComingCounter";
import {
  DEFAULT_POLICY,
  STATUS_LABEL,
  STATUS_ORDER,
  countComing,
  isComing,
  missingFields,
  type AttendanceEntry,
  type AttendanceStatus,
  type PolicySettings,
} from "@/domain/attendance";
import { useAttendanceActions, entryOf, useDraft, useDraftEntries, type UndoStep } from "@/lib/data/attendance";
import { useGroupMembers, useSettings } from "@/lib/data/queries";
import { normalizeForSearch } from "@/lib/text";
import type { GroupRow } from "@/lib/supabase/database.types";
import { Users } from "lucide-react";

import { AttendanceRow } from "./AttendanceRow";
import { MissingDialog, type MissingPerson } from "./MissingDialog";
import { ReportDialog } from "./ReportDialog";
import { SaveMeetingDialog } from "./SaveMeetingDialog";
import { STATUS_COLOR, STATUS_TEXT } from "./statusStyle";

export function AttendanceSheet({ group }: { group: GroupRow }) {
  const members = useGroupMembers(group);
  const draft = useDraft(group.id);
  const draftEntries = useDraftEntries(group.id);
  const settings = useSettings();
  const actions = useAttendanceActions();
  const toast = useToast();
  const confirm = useConfirm();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | "all">("all");
  const [undoStack, setUndoStack] = useState<UndoStep[]>([]);
  const [highlighted, setHighlighted] = useState<string | null>(null);

  const [saveOpen, setSaveOpen] = useState(false);
  const [saveAside, setSaveAside] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [missingOpen, setMissingOpen] = useState(false);

  const policy: PolicySettings = settings
    ? {
        late_threshold_minutes: settings.late_threshold_minutes,
        late_over_threshold_mode: settings.late_over_threshold_mode,
      }
    : DEFAULT_POLICY;

  const entriesOf = useMemo(() => {
    const map = new Map<string, AttendanceEntry>();
    for (const person of members ?? []) {
      map.set(person.id, entryOf(draftEntries?.get(person.id)));
    }
    return map;
  }, [members, draftEntries]);

  const comingCount = useMemo(
    () => countComing([...entriesOf.values()]),
    [entriesOf],
  );

  const counts = useMemo(() => {
    const byStatus = new Map<AttendanceStatus, number>();
    for (const entry of entriesOf.values()) {
      byStatus.set(entry.status, (byStatus.get(entry.status) ?? 0) + 1);
    }
    return byStatus;
  }, [entriesOf]);

  const visible = useMemo(() => {
    const needle = normalizeForSearch(query);
    return (members ?? []).filter((person) => {
      if (needle && !normalizeForSearch(person.name).includes(needle)) return false;
      if (statusFilter !== "all") {
        return (entriesOf.get(person.id)?.status ?? "unset") === statusFilter;
      }
      return true;
    });
  }, [members, query, statusFilter, entriesOf]);

  const missingPeople = useMemo<MissingPerson[]>(
    () =>
      (members ?? [])
        .map((person) => ({
          id: person.id,
          name: person.name,
          missing: missingFields(entriesOf.get(person.id) ?? { status: "unset" }),
        }))
        .filter((person) => person.missing.length > 0),
    [members, entriesOf],
  );

  const incompleteCount = useMemo(
    () =>
      (members ?? []).filter((person) => {
        const entry = entriesOf.get(person.id) ?? { status: "unset" as const };
        return entry.status === "unset" || missingFields(entry).length > 0;
      }).length,
    [members, entriesOf],
  );

  const pushUndo = (step: UndoStep) => setUndoStack((stack) => [...stack.slice(-19), step]);

  const handleChange = async (personId: string, next: AttendanceEntry) => {
    const step = await actions.setEntry(group.id, personId, next);
    pushUndo(step);
  };

  const handleMarkAllPresent = async () => {
    const ids = (members ?? []).map((person) => person.id);
    if (ids.length === 0) return;
    const step = await actions.setAll(group.id, ids, { status: "present" });
    pushUndo(step);
    toast({ message: `${ids.length} סומנו כמגיעים/ות`, tone: "success" });
  };

  const handleUndo = async () => {
    const step = undoStack.at(-1);
    if (!step) return;
    setUndoStack((stack) => stack.slice(0, -1));
    await actions.restore(group.id, step);
  };

  const jumpTo = (personId: string) => {
    setQuery("");
    setStatusFilter("all");
    setHighlighted(personId);
    window.setTimeout(() => {
      document.getElementById(`person-${personId}`)?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }, 60);
    window.setTimeout(() => setHighlighted(null), 2600);
  };

  const handleSaveClick = () => {
    if (missingPeople.length > 0) {
      setMissingOpen(true);
      return;
    }
    if ((members ?? []).length === 0) {
      toast({ message: "אין אנשים בקבוצה הזאת", tone: "danger" });
      return;
    }
    setSaveOpen(true);
  };

  const handleSave = async (values: { name: string; date: string; notes: string }) => {
    await actions.saveMeeting({
      groupId: group.id,
      name: values.name,
      date: values.date,
      notes: values.notes || null,
      people: (members ?? []).map((person) => ({
        personId: person.id,
        entry: entriesOf.get(person.id) ?? { status: "unset" },
      })),
      open: saveAside,
    });
    setSaveOpen(false);
    setUndoStack([]);
    toast({
      message: saveAside
        ? "הישיבה נשמרה בצד. אפשר להשלים אותה בהיסטוריה, והרשימה מוכנה לשבוע הבא"
        : "הישיבה נשמרה בהיסטוריה והרשימה אופסה",
      tone: "success",
    });
    setSaveAside(false);
  };

  const handleResetAll = async () => {
    const ids = (members ?? []).map((person) => person.id);
    const ok = await confirm({
      title: "לאפס את כל הסימונים?",
      message: "כל הסימונים בקבוצה הזאת יחזרו ל„לא נקבע”. הישיבות שכבר נשמרו לא ייפגעו.",
      confirmLabel: "אפס",
      destructive: true,
    });
    if (!ok) return;
    const step = await actions.setAll(group.id, ids, { status: "unset" });
    pushUndo(step);
  };

  const reportPeople = useMemo(
    () =>
      (members ?? []).map((person) => ({
        id: person.id,
        name: person.name,
        entry: entriesOf.get(person.id) ?? { status: "unset" },
      })),
    [members, entriesOf],
  );

  if (!members) return null;

  if (members.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="אין אנשים בקבוצה הזאת"
        description={
          group.auto_rule
            ? "הקבוצה מתמלאת אוטומטית. צריך להוסיף אנשים במסך האנשים."
            : "אפשר לשייך אנשים לקבוצה במסך הקבוצות."
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* כפתורי שמירה ודוח */}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={handleSaveClick} className="flex-1">
          <Save size={17} aria-hidden />
          שמירת הישיבה
        </Button>
        <Button variant="secondary" onClick={() => setReportOpen(true)} className="flex-1">
          <FileText size={17} aria-hidden />
          דוח
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void handleResetAll()}>
          איפוס
        </Button>
      </div>

      {/* מונה חי */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ComingCounter coming={comingCount} total={members.length} counts={counts} />
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => void handleMarkAllPresent()}>
            <CheckCheck size={15} aria-hidden />
            כולם מגיעים/ות
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void handleUndo()}
            disabled={undoStack.length === 0}
          >
            <Undo2 size={15} aria-hidden />
            ביטול
          </Button>
        </div>
      </div>

      <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש אדם" />

      {/* סינון לפי סטטוס */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setStatusFilter("all")}
          className={cn(
            "press min-h-9 rounded-full border px-3 text-xs font-semibold num",
            statusFilter === "all"
              ? "border-transparent bg-accent text-on-accent"
              : "border-separator-strong text-content-2 hover:bg-surface-2",
          )}
        >
          הכל ({members.length})
        </button>
        {STATUS_ORDER.map((status) => {
          const count = counts.get(status) ?? 0;
          if (count === 0) return null;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(active ? "all" : status)}
              className={cn(
                "press min-h-9 rounded-full border px-3 text-xs font-semibold num",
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
              {STATUS_LABEL[status]} ({count})
            </button>
          );
        })}
      </div>

      {visible.length === 0 ? (
        <EmptyState icon={Users} title="אין תוצאות" description="אפשר לנקות את החיפוש או הסינון." />
      ) : (
        <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
          {visible.map((person) => (
            <AttendanceRow
              key={person.id}
              person={person}
              entry={entriesOf.get(person.id) ?? { status: "unset" }}
              policy={policy}
              highlighted={highlighted === person.id}
              onChange={(next) => void handleChange(person.id, next)}
            />
          ))}
        </ul>
      )}

      {missingPeople.length > 0 && (
        <p className="text-xs text-danger">
          חסרים פרטים ל-{missingPeople.length} אנשים. אי אפשר לשמור עד שהם יושלמו.
        </p>
      )}

      <SaveMeetingDialog
        open={saveOpen}
        onOpenChange={(next) => {
          setSaveOpen(next);
          if (!next) setSaveAside(false);
        }}
        setAside={saveAside}
        incompleteCount={incompleteCount}
        defaultName={draft?.name ?? group.name}
        defaultDate={draft?.date ?? todayIso()}
        defaultNotes={draft?.notes ?? ""}
        comingCount={comingCount}
        totalCount={members.length}
        onSave={handleSave}
        onDateChange={(date) => void actions.setDraftMeta(group.id, { date })}
      />

      <ReportDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        people={reportPeople}
        policy={policy}
        title={draft?.name ?? group.name}
        date={draft?.date ?? todayIso()}
        notes={draft?.notes ?? null}
        defaultShowTotals={settings?.report_show_totals ?? true}
      />

      <MissingDialog
        open={missingOpen}
        onOpenChange={setMissingOpen}
        people={missingPeople}
        onJump={jumpTo}
        onSetAside={() => {
          setSaveAside(true);
          setSaveOpen(true);
        }}
      />
    </div>
  );
}

/** מיוצא לשימוש חיצוני: האם אדם נחשב מגיע. */
export { isComing };
