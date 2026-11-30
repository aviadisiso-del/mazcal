import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import { normalizeName } from "@/lib/text";
import type {
  ImportBatchRow,
  PersonRow,
  GroupRow,
  MeetingRow,
  AttendanceRow,
} from "@/lib/supabase/database.types";
import type { ParsedSheet, ParsedPerson, ParsedMeeting, CellResult } from "@/domain/excel-import";

function newId(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface ImportStats {
  groups: number;
  meetings: number;
  people: number;
  attendance: number;
}

export interface ImportResult {
  batchId: string;
  stats: ImportStats;
}

export function useImportBatches(): ImportBatchRow[] | undefined {
  return useLiveQuery(async () => {
    const all = await db.table("import_batches").toArray();
    return (all as ImportBatchRow[])
      .filter((b) => !b.undone_at)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, []);
}

export interface ImportActions {
  runImport: (
    sheets: ParsedSheet[],
    filename: string,
    nameMapping: Map<string, string>,
    meetingSkips: Set<string>,
  ) => Promise<ImportResult>;
  undoImport: (batchId: string) => Promise<void>;
}

export function useImportActions(): ImportActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<ImportActions>(() => {
    const runImport: ImportActions["runImport"] = async (
      sheets,
      filename,
      nameMapping,
      meetingSkips,
    ) => {
      const owner = requireOwner();
      const now = nowIso();
      const batchId = newId();

      // Load existing data for deduplication
      const existingGroups = await db.groups.filter((g) => !g.deleted_at).toArray();
      const existingPeople = await db.people.filter((p) => !p.deleted_at).toArray();
      const existingMeetings = await db.meetings.filter((m) => !m.deleted_at).toArray();

      const groupByName = new Map<string, GroupRow>();
      for (const g of existingGroups) groupByName.set(g.name, g);

      const personByNorm = new Map<string, PersonRow>();
      for (const p of existingPeople) personByNorm.set(normalizeName(p.name), p);

      const meetingKey = (groupId: string, name: string) => `${groupId}::${name}`;
      const existingMeetingKeys = new Set<string>();
      for (const m of existingMeetings) existingMeetingKeys.add(meetingKey(m.group_id, m.name));

      const stats: ImportStats = { groups: 0, meetings: 0, people: 0, attendance: 0 };

      const newGroups: Record<string, unknown>[] = [];
      const newPeople: Record<string, unknown>[] = [];
      const newMeetings: Record<string, unknown>[] = [];
      const newAttendance: Record<string, unknown>[] = [];
      const newMembers: Record<string, unknown>[] = [];

      // Track newly created people/groups by this import to avoid re-creating
      const createdGroups = new Map<string, string>();
      const createdPeople = new Map<string, string>();

      for (const sheet of sheets) {
        // Find or create group
        let groupId: string;
        if (groupByName.has(sheet.sheetName)) {
          groupId = groupByName.get(sheet.sheetName)!.id;
        } else if (createdGroups.has(sheet.sheetName)) {
          groupId = createdGroups.get(sheet.sheetName)!;
        } else {
          groupId = newId();
          createdGroups.set(sheet.sheetName, groupId);
          newGroups.push({
            id: groupId,
            owner_id: owner,
            system_key: null,
            name: sheet.sheetName,
            auto_rule: null,
            sort_order: existingGroups.length + createdGroups.size,
            created_at: now,
            updated_at: now,
            client_updated_at: now,
            deleted_at: null,
          });
          stats.groups++;
        }

        // Resolve people: nameMapping overrides, then normalize-match
        const resolvedPeople = new Map<string, string>(); // parsedName → personId
        for (const person of sheet.people) {
          const resolvedName = nameMapping.get(person.name) ?? person.name;
          const norm = normalizeName(resolvedName);

          let personId: string | undefined;
          if (personByNorm.has(norm)) {
            personId = personByNorm.get(norm)!.id;
          } else if (createdPeople.has(norm)) {
            personId = createdPeople.get(norm)!;
          }

          if (!personId) {
            personId = newId();
            createdPeople.set(norm, personId);
            newPeople.push({
              id: personId,
              owner_id: owner,
              name: resolvedName,
              phone: null,
              sort_order: existingPeople.length + createdPeople.size,
              created_at: now,
              updated_at: now,
              client_updated_at: now,
              deleted_at: null,
            });
            stats.people++;
          }

          resolvedPeople.set(person.name, personId);

          // Add group membership
          newMembers.push({
            group_id: groupId,
            person_id: personId,
            owner_id: owner,
            auto: false,
            created_at: now,
            updated_at: now,
            client_updated_at: now,
            deleted_at: null,
          });
        }

        // Create meetings
        for (const meeting of sheet.meetings) {
          const skipKey = `${sheet.sheetName}::${meeting.name}`;
          if (meetingSkips.has(skipKey)) continue;

          // Skip if already exists (re-import protection)
          if (existingMeetingKeys.has(meetingKey(groupId, meeting.name))) continue;

          const meetingId = newId();
          const date = meeting.date ?? now.slice(0, 10);

          newMeetings.push({
            id: meetingId,
            owner_id: owner,
            group_id: groupId,
            name: meeting.name,
            date,
            notes: null,
            import_batch_id: batchId,
            import_key: `${sheet.sheetName}::${meeting.name}`,
            created_at: now,
            updated_at: now,
            client_updated_at: now,
            deleted_at: null,
          });
          stats.meetings++;

          // Attendance for this meeting
          for (const person of sheet.people) {
            const cell = person.attendance.get(meeting.columnIndex);
            if (!cell || !cell.entry || cell.entry.status === "unset") continue;

            const personId = resolvedPeople.get(person.name);
            if (!personId) continue;

            newAttendance.push({
              id: newId(),
              owner_id: owner,
              meeting_id: meetingId,
              person_id: personId,
              status: cell.entry.status,
              justified: cell.entry.justified ?? null,
              late_minutes: cell.entry.late_minutes ?? null,
              leave_time: cell.entry.leave_time ?? null,
              arrived: cell.entry.arrived ?? null,
              reason: cell.entry.reason ?? null,
              notes: cell.entry.notes ?? null,
              late_counts_as_absence: false,
              source_label: cell.raw || null,
              created_at: now,
              updated_at: now,
              client_updated_at: now,
            });
            stats.attendance++;
          }
        }
      }

      // Write everything through sync engine
      if (newGroups.length) await sync.mutateMany("groups", newGroups);
      if (newPeople.length) await sync.mutateMany("people", newPeople);
      if (newMembers.length) await sync.mutateMany("group_members", newMembers);
      if (newMeetings.length) await sync.mutateMany("meetings", newMeetings);
      if (newAttendance.length) await sync.mutateMany("attendance", newAttendance);

      // Write import batch record
      await db.table("import_batches").put({
        id: batchId,
        owner_id: owner,
        filename,
        stats,
        created_at: now,
        undone_at: null,
      } satisfies ImportBatchRow);

      return { batchId, stats };
    };

    const undoImport: ImportActions["undoImport"] = async (batchId) => {
      requireOwner();
      const now = nowIso();

      // Soft-delete all meetings from this batch
      const meetings = await db.meetings
        .filter((m) => m.import_batch_id === batchId && !m.deleted_at)
        .toArray();

      const toDelete = meetings.map((m) => ({ ...m, deleted_at: now }));
      if (toDelete.length) await sync.mutateMany("meetings", toDelete as unknown as Record<string, unknown>[]);

      // Mark batch as undone
      const batch = await db.table("import_batches").get(batchId) as ImportBatchRow | undefined;
      if (batch) {
        await db.table("import_batches").put({ ...batch, undone_at: now });
      }
    };

    return { runImport, undoImport };
  }, [requireOwner]);
}
