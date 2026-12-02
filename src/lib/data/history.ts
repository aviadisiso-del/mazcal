import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { AttendanceRow, MeetingRow, PersonRow } from "@/lib/supabase/database.types";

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

export interface LatestMeetingView extends MeetingRow {
  groupName: string;
  comingCount: number;
  totalCount: number;
}

/** הישיבה האחרונה שנשמרה, עם כמות מגיעים. */
export function useLatestMeeting(): LatestMeetingView | null | undefined {
  return useLiveQuery(async () => {
    const meetings = await db.meetings
      .filter((m) => !m.deleted_at)
      .toArray();
    if (meetings.length === 0) return null;

    meetings.sort((a, b) => {
      const da = a.date ?? "";
      const db_ = b.date ?? "";
      return db_.localeCompare(da) || b.created_at.localeCompare(a.created_at);
    });
    const latest = meetings[0];
    if (!latest) return null;

    const group = await db.groups.get(latest.group_id);
    const rows = await db.attendance.where("meeting_id").equals(latest.id).toArray();
    const comingStatuses = new Set(["present", "late", "early_leave"]);
    const comingCount = rows.filter((r) => comingStatuses.has(r.status)).length;

    return {
      id: latest.id,
      owner_id: latest.owner_id,
      group_id: latest.group_id,
      name: latest.name,
      date: latest.date,
      notes: latest.notes,
      import_batch_id: latest.import_batch_id,
      import_key: latest.import_key,
      created_at: latest.created_at,
      updated_at: latest.updated_at,
      client_updated_at: latest.client_updated_at,
      deleted_at: latest.deleted_at,
      groupName: group?.name ?? "",
      comingCount,
      totalCount: rows.length,
    };
  }, []);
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
