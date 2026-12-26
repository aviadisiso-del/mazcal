import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db, tableOf } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import { missingFields, type AttendanceEntry } from "@/domain/attendance";

/** ישיבה ששמורה בצד ועוד לא הושלמה מסומנת כך ב-import_key. */
export const OPEN_MEETING_PREFIX = "open:";
import type { DraftAttendanceRow, DraftRow } from "@/lib/supabase/database.types";

/** הטיוטה של הישיבה הפעילה בקבוצה: שם, תאריך והערה. */
export function useDraft(groupId: string | undefined): DraftRow | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return undefined;
    const rows = await db.drafts.where("group_id").equals(groupId).toArray();
    return rows[0];
  }, [groupId]);
}

/** הסימונים בטיוטה, לפי מזהה אדם. מי שאין לו שורה נחשב "לא נקבע". */
export function useDraftEntries(
  groupId: string | undefined,
): Map<string, DraftAttendanceRow> | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return new Map<string, DraftAttendanceRow>();
    const rows = await db.draft_attendance.where("group_id").equals(groupId).toArray();
    return new Map(rows.map((row) => [row.person_id, row]));
  }, [groupId]);
}

export const EMPTY_ENTRY: AttendanceEntry = { status: "unset" };

/** ממיר שורת טיוטה לסימון, או מחזיר "לא נקבע" כשאין שורה. */
export function entryOf(row: DraftAttendanceRow | undefined): AttendanceEntry {
  if (!row) return EMPTY_ENTRY;
  return {
    status: row.status,
    justified: row.justified,
    late_minutes: row.late_minutes,
    leave_time: row.leave_time,
    arrived: row.arrived,
    reason: row.reason,
    notes: row.notes,
  };
}

/** צעד אחד להחזרה, כדי שאפשר יהיה לבטל את הפעולה האחרונה. */
export interface UndoStep {
  label: string;
  rows: Array<{ personId: string; row: DraftAttendanceRow | undefined }>;
}

export interface AttendanceActions {
  setEntry: (groupId: string, personId: string, entry: AttendanceEntry) => Promise<UndoStep>;
  setAll: (groupId: string, personIds: string[], entry: AttendanceEntry) => Promise<UndoStep>;
  setDraftMeta: (
    groupId: string,
    patch: { name?: string | null; date?: string | null; notes?: string | null },
  ) => Promise<void>;
  restore: (groupId: string, step: UndoStep) => Promise<void>;
  saveMeeting: (args: {
    groupId: string;
    name: string;
    date: string;
    notes: string | null;
    people: Array<{ personId: string; entry: AttendanceEntry }>;
    /** שמירה בצד: נשמרים רק הסימונים השלמים, והישיבה נשארת פתוחה להשלמה. */
    open?: boolean;
  }) => Promise<string>;
}

function draftRow(
  ownerId: string,
  groupId: string,
  personId: string,
  entry: AttendanceEntry,
): Record<string, unknown> {
  return {
    owner_id: ownerId,
    group_id: groupId,
    person_id: personId,
    status: entry.status,
    justified: entry.justified ?? null,
    late_minutes: entry.late_minutes ?? null,
    leave_time: entry.leave_time ?? null,
    arrived: entry.arrived ?? null,
    reason: entry.reason ?? null,
    notes: entry.notes ?? null,
  };
}

export function useAttendanceActions(): AttendanceActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<AttendanceActions>(() => {
    const snapshot = async (
      groupId: string,
      personIds: string[],
    ): Promise<Array<{ personId: string; row: DraftAttendanceRow | undefined }>> => {
      const owner = requireOwner();
      const rows = await Promise.all(
        personIds.map((personId) => db.draft_attendance.get([owner, groupId, personId])),
      );
      return personIds.map((personId, index) => ({ personId, row: rows[index] }));
    };

    const setAll = async (
      groupId: string,
      personIds: string[],
      entry: AttendanceEntry,
    ): Promise<UndoStep> => {
      const owner = requireOwner();
      const before = await snapshot(groupId, personIds);
      await sync.mutateMany(
        "draft_attendance",
        personIds.map((personId) => draftRow(owner, groupId, personId, entry)),
      );
      return { label: "סימון", rows: before };
    };

    const setEntry = async (
      groupId: string,
      personId: string,
      entry: AttendanceEntry,
    ): Promise<UndoStep> => setAll(groupId, [personId], entry);

    const restore = async (groupId: string, step: UndoStep): Promise<void> => {
      const owner = requireOwner();
      await sync.mutateMany(
        "draft_attendance",
        step.rows.map(({ personId, row }) =>
          row
            ? { ...row }
            : draftRow(owner, groupId, personId, { status: "unset" }),
        ),
      );
    };

    const setDraftMeta = async (
      groupId: string,
      patch: { name?: string | null; date?: string | null; notes?: string | null },
    ): Promise<void> => {
      const owner = requireOwner();
      const current = await db.drafts.get([owner, groupId]);
      await sync.mutate("drafts", {
        owner_id: owner,
        group_id: groupId,
        name: patch.name !== undefined ? patch.name : (current?.name ?? null),
        date: patch.date !== undefined ? patch.date : (current?.date ?? null),
        notes: patch.notes !== undefined ? patch.notes : (current?.notes ?? null),
        created_at: current?.created_at ?? new Date().toISOString(),
      });
    };

    /**
     * שומר תמונת מצב להיסטוריה. הכתיבה המקומית והאיפוס קורים יחד
     * בטרנזקציה אחת, כך שאי אפשר להישאר עם רשימה שאופסה בלי שנשמרה.
     * ההעלאה לשרת מתבצעת מהתור, בסדר: קודם הישיבה ואחר כך הרשומות.
     */
    const saveMeeting: AttendanceActions["saveMeeting"] = async ({
      groupId,
      name,
      date,
      notes,
      people,
      open = false,
    }) => {
      const owner = requireOwner();
      const meetingId = crypto.randomUUID();
      const now = new Date().toISOString();

      const meeting = {
        id: meetingId,
        owner_id: owner,
        group_id: groupId,
        name: name.trim(),
        date,
        notes: notes?.trim() || null,
        import_batch_id: null,
        import_key: open ? `${OPEN_MEETING_PREFIX}${meetingId}` : null,
        created_at: now,
        deleted_at: null,
      };

      const saved = open
        ? people.filter(({ entry }) => entry.status !== "unset" && missingFields(entry).length === 0)
        : people;

      const attendance = saved.map(({ personId, entry }) => ({
        id: crypto.randomUUID(),
        owner_id: owner,
        meeting_id: meetingId,
        person_id: personId,
        status: entry.status,
        justified: entry.justified ?? null,
        late_minutes: entry.late_minutes ?? null,
        leave_time: entry.leave_time ?? null,
        arrived: entry.arrived ?? null,
        reason: entry.reason ?? null,
        notes: entry.notes ?? null,
        late_counts_as_absence: false,
        source_label: null,
        created_at: now,
      }));

      const cleared = people.map(({ personId }) =>
        draftRow(owner, groupId, personId, { status: "unset" }),
      );

      const stamp = { updated_at: now, client_updated_at: now };

      await db.transaction(
        "rw",
        tableOf("meetings"),
        tableOf("attendance"),
        tableOf("draft_attendance"),
        tableOf("drafts"),
        db.outbox,
        async () => {
          await tableOf("meetings").put({ ...meeting, ...stamp });
          await tableOf("attendance").bulkPut(attendance.map((row) => ({ ...row, ...stamp })));
          await tableOf("draft_attendance").bulkPut(cleared.map((row) => ({ ...row, ...stamp })));
          await tableOf("drafts").put({
            owner_id: owner,
            group_id: groupId,
            name: null,
            date: null,
            notes: null,
            created_at: now,
            ...stamp,
          });

          await db.outbox.bulkAdd([
            { table: "meetings", row: { ...meeting, ...stamp }, createdAt: Date.now(), attempts: 0 },
            ...attendance.map((row) => ({
              table: "attendance" as const,
              row: { ...row, ...stamp },
              createdAt: Date.now(),
              attempts: 0,
            })),
            ...cleared.map((row) => ({
              table: "draft_attendance" as const,
              row: { ...row, ...stamp },
              createdAt: Date.now(),
              attempts: 0,
            })),
            {
              table: "drafts" as const,
              row: {
                owner_id: owner,
                group_id: groupId,
                name: null,
                date: null,
                notes: null,
                created_at: now,
                ...stamp,
              },
              createdAt: Date.now(),
              attempts: 0,
            },
          ]);
        },
      );

      void sync.sync();
      return meetingId;
    };

    return { setEntry, setAll, setDraftMeta, restore, saveMeeting };
  }, [requireOwner]);
}
