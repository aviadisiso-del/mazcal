import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { AttendanceEntry } from "@/domain/attendance";
import type { AttendanceRow, MeetingRow, PersonRow } from "@/lib/supabase/database.types";

import { OPEN_MEETING_PREFIX } from "./attendance";
import { membersOfGroup } from "./queries";

export interface MeetingView extends MeetingRow {
  attendanceCount: number;
  groupName: string;
}

export interface AttendanceView extends AttendanceRow {
  personName: string;
  personDeleted: boolean;
}

export function useMeetings(groupId: string | undefined): MeetingView[] | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return [];
    const meetings = await db.meetings
      .where("group_id")
      .equals(groupId)
      .filter((m) => !m.deleted_at)
      .toArray();

    const group = await db.groups.get(groupId);
    const groupName = group?.name ?? "";

    const counts = await Promise.all(
      meetings.map((m) =>
        db.attendance.where("meeting_id").equals(m.id).count(),
      ),
    );

    return meetings
      .map((m, i) => ({ ...m, attendanceCount: counts[i] ?? 0, groupName }))
      .sort((a, b) => {
        const da = a.date ?? "";
        const db_ = b.date ?? "";
        return db_.localeCompare(da) || b.created_at.localeCompare(a.created_at);
      });
  }, [groupId]);
}

export function useMeetingAttendance(
  meetingId: string | undefined,
): AttendanceView[] | undefined {
  return useLiveQuery(async () => {
    if (!meetingId) return [];
    const rows = await db.attendance
      .where("meeting_id")
      .equals(meetingId)
      .toArray();

    const personIds = [...new Set(rows.map((r) => r.person_id))];
    const people = await db.people.bulkGet(personIds);
    const personMap = new Map<string, PersonRow>();
    for (const p of people) if (p) personMap.set(p.id, p);

    return rows
      .map((r) => ({
        ...r,
        personName: personMap.get(r.person_id)?.name ?? "(נמחק)",
        personDeleted: personMap.get(r.person_id)?.deleted_at != null || !personMap.has(r.person_id),
      }))
      .sort((a, b) => a.personName.localeCompare(b.personName, "he"));
  }, [meetingId]);
}

export interface ActiveDraftView {
  groupId: string;
  groupKey: string;
  groupName: string;
  draftName: string;
  draftDate: string | null;
  comingCount: number;
  totalCount: number;
}

/**
 * הרשימה הפעילה — הקבוצה האחרונה שנפתחה במסך נוכחות, עם ספירת
 * הסימונים בטיוטה שלה כרגע ("מגיעים כעת", לא "הגיעו בישיבה שנשמרה").
 */
export function useActiveDraft(lastGroupId: string | null): ActiveDraftView | null | undefined {
  return useLiveQuery(async () => {
    if (!lastGroupId) return null;
    const group = await db.groups.get(lastGroupId);
    if (!group || group.deleted_at) return null;

    const [memberIds, draftRows, draftMeta] = await Promise.all([
      membersOfGroup(group),
      db.draft_attendance.where("group_id").equals(group.id).toArray(),
      db.drafts.where("group_id").equals(group.id).toArray(),
    ]);

    const inGroup = new Set(memberIds);
    const comingStatuses = new Set(["present", "late", "early_leave"]);
    const comingCount = draftRows.filter(
      (r) => inGroup.has(r.person_id) && comingStatuses.has(r.status),
    ).length;

    const draft = draftMeta[0];

    return {
      groupId: group.id,
      groupKey: group.system_key ?? group.id,
      groupName: group.name,
      draftName: draft?.name ?? group.name,
      draftDate: draft?.date ?? null,
      comingCount,
      totalCount: memberIds.length,
    };
  }, [lastGroupId]);
}

export interface HistoryActions {
  updateMeeting: (id: string, patch: { name?: string; date?: string; notes?: string | null }) => Promise<void>;
  deleteMeeting: (id: string) => Promise<void>;
  restoreMeeting: (id: string) => Promise<void>;
  setMeetingEntry: (meetingId: string, personId: string, entry: AttendanceEntry) => Promise<void>;
}

export function useHistoryActions(): HistoryActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<HistoryActions>(() => {
    const updateMeeting: HistoryActions["updateMeeting"] = async (id, patch) => {
      requireOwner();
      const current = await db.meetings.get(id);
      if (!current) return;
      await sync.mutate("meetings", {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.date !== undefined ? { date: patch.date } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes?.trim() || null } : {}),
      });
    };

    const deleteMeeting: HistoryActions["deleteMeeting"] = async (id) => {
      requireOwner();
      const current = await db.meetings.get(id);
      if (!current) return;
      await sync.mutate("meetings", { ...current, deleted_at: new Date().toISOString() });
    };

    const restoreMeeting: HistoryActions["restoreMeeting"] = async (id) => {
      requireOwner();
      const current = await db.meetings.get(id);
      if (!current) return;
      await sync.mutate("meetings", { ...current, deleted_at: null });
    };

    const setMeetingEntry: HistoryActions["setMeetingEntry"] = async (meetingId, personId, entry) => {
      const owner = requireOwner();
      const existing = await db.attendance
        .where("[meeting_id+person_id]")
        .equals([meetingId, personId])
        .first();
      await sync.mutate("attendance", {
        id: existing?.id ?? crypto.randomUUID(),
        owner_id: existing?.owner_id ?? owner,
        meeting_id: meetingId,
        person_id: personId,
        status: entry.status,
        justified: entry.justified ?? null,
        late_minutes: entry.late_minutes ?? null,
        leave_time: entry.leave_time ?? null,
        arrived: entry.arrived ?? null,
        reason: existing?.reason ?? null,
        notes: existing?.notes ?? null,
        late_counts_as_absence: existing?.late_counts_as_absence ?? false,
        source_label: entry.source_label ?? null,
        created_at: existing?.created_at ?? new Date().toISOString(),
      });

      const meeting = await db.meetings.get(meetingId);
      if (meeting?.import_key?.startsWith(OPEN_MEETING_PREFIX) && (await missingCount(meeting)) === 0) {
        await sync.mutate("meetings", { ...meeting, import_key: null });
      }
    };

    return { updateMeeting, deleteMeeting, restoreMeeting, setMeetingEntry };
  }, [requireOwner]);
}

async function missingCount(meeting: MeetingRow): Promise<number> {
  const group = await db.groups.get(meeting.group_id);
  if (!group) return 0;
  const [memberIds, rows] = await Promise.all([
    membersOfGroup(group),
    db.attendance.where("meeting_id").equals(meeting.id).toArray(),
  ]);
  const have = new Set(rows.map((r) => r.person_id));
  const people = await db.people.bulkGet([...memberIds].filter((id) => !have.has(id)));
  return people.filter((p) => p && !p.deleted_at).length;
}

export interface OpenMeetingView extends MeetingRow {
  groupKey: string;
  groupName: string;
  missing: number;
}

/** ישיבות ששמורות בצד ועוד חסרים בהן אנשים, מכל הקבוצות. */
export function useOpenMeetings(): OpenMeetingView[] | undefined {
  return useLiveQuery(async () => {
    const meetings = await db.meetings
      .filter((m) => !m.deleted_at && Boolean(m.import_key?.startsWith(OPEN_MEETING_PREFIX)))
      .toArray();
    const result: OpenMeetingView[] = [];
    for (const meeting of meetings) {
      const group = await db.groups.get(meeting.group_id);
      if (!group || group.deleted_at) continue;
      result.push({
        ...meeting,
        groupKey: group.system_key ?? group.id,
        groupName: group.name,
        missing: await missingCount(meeting),
      });
    }
    return result.sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, []);
}

/** חברי הקבוצה הפעילים שאין להם רשומה בישיבה. */
export function useMissingMembers(meeting: MeetingRow | undefined): PersonRow[] | undefined {
  return useLiveQuery(async () => {
    if (!meeting) return [];
    const group = await db.groups.get(meeting.group_id);
    if (!group) return [];
    const [memberIds, rows] = await Promise.all([
      membersOfGroup(group),
      db.attendance.where("meeting_id").equals(meeting.id).toArray(),
    ]);
    const have = new Set(rows.map((r) => r.person_id));
    const people = await db.people.bulkGet([...memberIds].filter((id) => !have.has(id)));
    return people
      .filter((p): p is PersonRow => Boolean(p) && !p!.deleted_at)
      .sort((a, b) => a.name.localeCompare(b.name, "he"));
  }, [meeting?.id, meeting?.group_id]);
}
