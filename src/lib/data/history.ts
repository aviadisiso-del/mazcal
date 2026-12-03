import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { AttendanceRow, MeetingRow, PersonRow } from "@/lib/supabase/database.types";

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

    return { updateMeeting, deleteMeeting, restoreMeeting };
  }, [requireOwner]);
}
