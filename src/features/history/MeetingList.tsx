import { useState } from "react";
import { Calendar, ChevronLeft, Download } from "lucide-react";

import { Button } from "@/components/ui/Button";
import { SearchInput } from "@/components/ui/Field";
import { EmptyState } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/domain/dates";
import {
  DEFAULT_POLICY,
  type PolicySettings,
  type AttendanceEntry,
} from "@/domain/attendance";
import {
  useMeetings,
  type MeetingView,
} from "@/lib/data/history";
import { useSettings } from "@/lib/data/queries";
import { normalizeForSearch } from "@/lib/text";
import type { GroupRow } from "@/lib/supabase/database.types";

import { MeetingDetail } from "./MeetingDetail";

function MeetingCard({
  meeting,
  onClick,
}: {
  meeting: MeetingView;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex w-full min-h-16 items-center gap-3 border-b border-separator px-4 transition-colors duration-150 last:border-b-0 hover:bg-surface-2 text-start"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{meeting.name}</span>
          <span className="mt-0.5 flex items-center gap-2 text-xs text-content-3">
            <Calendar size={12} aria-hidden />
            {formatDate(meeting.date)}
            <span className="text-content-3">· {meeting.attendanceCount} אנשים</span>
          </span>
        </span>
        <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
      </button>
    </li>
  );
}

interface MeetingListProps {
  group: GroupRow;
}

export function MeetingList({ group }: MeetingListProps) {
  const meetings = useMeetings(group.id);
  const settings = useSettings();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<MeetingView | null>(null);

  const policy: PolicySettings = settings
    ? { late_threshold_minutes: settings.late_threshold_minutes, late_over_threshold_mode: settings.late_over_threshold_mode }
    : DEFAULT_POLICY;

  const filtered = (() => {
    if (!meetings) return undefined;
    const needle = normalizeForSearch(query);
    if (!needle) return meetings;
    return meetings.filter(
      (m) =>
        normalizeForSearch(m.name).includes(needle) ||
        formatDate(m.date).includes(needle) ||
        m.date.includes(needle),
    );
  })();

  const handleExportAll = async () => {
    if (!meetings || meetings.length === 0) return;

    const { exportHistoryToExcel, downloadBlob } = await import("@/domain/excel-export");
    const { db } = await import("@/lib/db/local");
    const { sortPeople } = await import("@/domain/roles");

    const [allPeople, roleRows] = await Promise.all([
      db.people.toArray(),
      db.person_roles.toArray(),
    ]);
    const rolesByPerson = new Map<string, string[]>();
    for (const row of roleRows) {
      if (row.deleted_at) continue;
      const list = rolesByPerson.get(row.person_id);
      if (list) list.push(row.role);
      else rolesByPerson.set(row.person_id, [row.role]);
    }
    const people = sortPeople(
      allPeople
        .filter((p) => !p.deleted_at)
        .map((p) => ({ ...p, roles: rolesByPerson.get(p.id) ?? [] })),
    );

    const rawExports = await Promise.all(
      meetings.map(async (m) => {
        const rows = await db.attendance.where("meeting_id").equals(m.id).toArray();
        return { meeting: m, rows };
      }),
    );

    // Duplicate saves of the same meeting (same date and name) become one column,
    // and each person takes their most recently updated record across the duplicates.
    const mergedByMeeting = new Map<
      string,
      { meeting: (typeof meetings)[number]; byPerson: Map<string, { updatedAt: string; entry: AttendanceEntry }> }
    >();
    for (const { meeting, rows } of rawExports) {
      const key = `${meeting.date}::${meeting.name}`;
      let group = mergedByMeeting.get(key);
      if (!group) {
        group = { meeting, byPerson: new Map() };
        mergedByMeeting.set(key, group);
      }
      for (const r of rows) {
        const prev = group.byPerson.get(r.person_id);
        if (prev && prev.updatedAt >= r.updated_at) continue;
        group.byPerson.set(r.person_id, {
          updatedAt: r.updated_at,
          entry: {
            status: r.status,
            justified: r.justified,
            late_minutes: r.late_minutes,
            leave_time: r.leave_time,
            arrived: r.arrived,
            reason: r.reason,
            notes: r.notes,
            source_label: r.source_label,
          } as AttendanceEntry,
        });
      }
    }
    const exportMeetings = [...mergedByMeeting.values()].map((g) => ({
      meeting: g.meeting,
      attendance: [...g.byPerson.entries()].map(([personId, r]) => ({ personId, entry: r.entry })),
    }));

    // only include people who appear in at least one of the exported meetings
    const attendingIds = new Set(
      exportMeetings.flatMap((m) => m.attendance.map((a) => a.personId)),
    );
    const filteredPeople = people.filter((p) => attendingIds.has(p.id));

    const blob = await exportHistoryToExcel({
      groupName: group.name,
      meetings: exportMeetings,
      people: filteredPeople,
      policy,
    });
    downloadBlob(blob, `${group.name} - היסטוריה.xlsx`);
    toast({ message: "הקובץ ירד", tone: "success" });
  };

  if (!filtered) return null;

  if (filtered.length === 0 && !query) {
    return (
      <EmptyState
        icon={Calendar}
        title="אין ישיבות"
        description="ישיבות שנשמרות ממסך הנוכחות מופיעות כאן."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="flex-1">
          <SearchInput value={query} onValueChange={setQuery} placeholder="חיפוש ישיבה" />
        </div>
        {meetings && meetings.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => void handleExportAll()}>
            <Download size={15} aria-hidden />
            ייצוא הכל
          </Button>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={Calendar} title="אין תוצאות" description="אפשר לנקות את החיפוש." />
      ) : (
        <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
          {filtered.map((m) => (
            <MeetingCard key={m.id} meeting={m} onClick={() => setSelected(m)} />
          ))}
        </ul>
      )}

      <p className="text-center text-xs text-content-3">
        {meetings?.length ?? 0} ישיבות
      </p>

      {selected && (
        <MeetingDetail
          meeting={selected}
          open={Boolean(selected)}
          onOpenChange={(open) => { if (!open) setSelected(null); }}
          onDeleted={() => setSelected(null)}
        />
      )}
    </div>
  );
}
