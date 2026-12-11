import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import { useSettings } from "./queries";
import { DEFAULT_POLICY, type PolicySettings } from "@/domain/attendance";
import {
  computePersonStats,
  evaluateRule,
  type AttendanceRecord,
  type PersonStats,
  type PolicyRule,
  type PolicyAlert,
} from "@/domain/analysis";
import type {
  PolicyRuleRow,
} from "@/lib/supabase/database.types";

export function usePolicy(): PolicySettings {
  const settings = useSettings();
  if (!settings) return DEFAULT_POLICY;
  return {
    late_threshold_minutes: settings.late_threshold_minutes,
    late_over_threshold_mode: settings.late_over_threshold_mode,
  };
}

export function usePolicyRules(): PolicyRuleRow[] | undefined {
  return useLiveQuery(async () => {
    const rows = await db.policy_rules.filter((r) => !r.deleted_at && r.active).toArray();
    return rows.sort((a, b) => a.sort_order - b.sort_order);
  }, []);
}

export function usePersonRecords(
  personId: string | undefined,
  groupId: string | undefined,
): AttendanceRecord[] | undefined {
  return useLiveQuery(async () => {
    if (!personId || !groupId) return [];
    const rawRows = await db.attendance.where("person_id").equals(personId).toArray();
    // deduplicate by meeting_id — keep last seen
    const rowMap = new Map<string, typeof rawRows[0]>();
    for (const r of rawRows) rowMap.set(r.meeting_id, r);
    const rows = [...rowMap.values()];

    const meetingIds = rows.map((r) => r.meeting_id);
    const meetings = await db.meetings.bulkGet(meetingIds);
    const meetingMap = new Map(meetings.filter(Boolean).map((m) => [m!.id, m!]));

    return rows
      .filter((r) => {
        const m = meetingMap.get(r.meeting_id);
        return m && !m.deleted_at && m.group_id === groupId;
      })
      .map((r) => ({
        meetingId: r.meeting_id,
        meetingDate: meetingMap.get(r.meeting_id)!.date,
        meetingName: meetingMap.get(r.meeting_id)!.name,
        entry: {
          status: r.status,
          justified: r.justified,
          late_minutes: r.late_minutes,
          leave_time: r.leave_time,
          arrived: r.arrived,
          reason: r.reason,
          notes: r.notes,
          source_label: r.source_label,
        },
      }));
  }, [personId, groupId]);
}

export function useGroupRecords(
  groupId: string | undefined,
): Map<string, AttendanceRecord[]> | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return new Map();
    const rawMeetings = await db.meetings
      .where("group_id")
      .equals(groupId)
      .filter((m) => !m.deleted_at)
      .toArray();

    // Group meetings by (date, name) so that duplicate saves of the same meeting
    // (e.g. after a sync failure) are treated as one logical meeting.
    // Keep the representative with the latest updated_at; collect all IDs for attendance.
    const contentGroups = new Map<string, { rep: typeof rawMeetings[0]; allIds: string[] }>();
    for (const m of rawMeetings) {
      const key = `${m.date}::${m.name}`;
      const existing = contentGroups.get(key);
      if (!existing) {
        contentGroups.set(key, { rep: m, allIds: [m.id] });
      } else {
        existing.allIds.push(m.id);
        if (m.updated_at > existing.rep.updated_at) existing.rep = m;
      }
    }

    // Canonical meeting list (one per logical meeting)
    const meetings = [...contentGroups.values()].map((g) => g.rep);
    // All meeting IDs including duplicates, mapped to their canonical ID
    const allMeetingIds = [...contentGroups.values()].flatMap((g) => g.allIds);
    const canonicalId = new Map<string, string>();
    for (const { rep, allIds } of contentGroups.values()) {
      for (const id of allIds) canonicalId.set(id, rep.id);
    }

    if (allMeetingIds.length === 0) return new Map();

    const rawAttendance = await db.attendance
      .where("meeting_id")
      .anyOf(allMeetingIds)
      .toArray();

    // Deduplicate attendance by (canonical_meeting_id, person_id) — keep most recently updated
    const attendanceMap = new Map<string, typeof rawAttendance[0]>();
    for (const r of rawAttendance) {
      const canon = canonicalId.get(r.meeting_id) ?? r.meeting_id;
      const key = `${canon}::${r.person_id}`;
      const existing = attendanceMap.get(key);
      if (!existing || (r.updated_at ?? "") > (existing.updated_at ?? "")) {
        attendanceMap.set(key, r);
      }
    }
    const allAttendance = [...attendanceMap.values()];

    const meetingMap = new Map(meetings.map((m) => [m.id, m]));
    const byPerson = new Map<string, AttendanceRecord[]>();

    for (const r of allAttendance) {
      const canon = canonicalId.get(r.meeting_id) ?? r.meeting_id;
      const meeting = meetingMap.get(canon);
      if (!meeting) continue;
      const records = byPerson.get(r.person_id) ?? [];
      records.push({
        meetingId: canon,
        meetingDate: meeting.date,
        entry: {
          status: r.status,
          justified: r.justified,
          late_minutes: r.late_minutes,
          leave_time: r.leave_time,
          arrived: r.arrived,
          reason: r.reason,
          notes: r.notes,
          source_label: r.source_label,
        },
      });
      byPerson.set(r.person_id, records);
    }

    return byPerson;
  }, [groupId]);
}

export function useGroupStats(
  groupId: string | undefined,
): Array<PersonStats & { personName: string }> | undefined {
  const records = useGroupRecords(groupId);
  const policy = usePolicy();

  const people = useLiveQuery(async () => {
    return db.people.filter((p) => !p.deleted_at).toArray();
  }, []);

  return useMemo(() => {
    if (!records || !people) return undefined;
    const personMap = new Map(people.map((p) => [p.id, p]));

    return [...records.entries()]
      .map(([personId, recs]) => {
        const stats = computePersonStats(recs, policy);
        const person = personMap.get(personId);
        return {
          ...stats,
          personId,
          personName: person?.name ?? "(נמחק)",
        };
      })
      .sort((a, b) => b.absencePercent - a.absencePercent);
  }, [records, people, policy]);
}

export function useAlerts(
  groupId: string | undefined,
): PolicyAlert[] | undefined {
  const rules = usePolicyRules();
  const records = useGroupRecords(groupId);
  const policy = usePolicy();

  const handledRows = useLiveQuery(async () => {
    return db.policy_alerts_handled.filter((h) => !h.deleted_at).toArray();
  }, []);

  return useMemo(() => {
    if (!rules || !records || !handledRows) return undefined;

    const handledSet = new Set(
      handledRows.map((h) => `${h.person_id}::${h.rule_id}`),
    );

    const alerts: PolicyAlert[] = [];

    for (const [personId, personRecords] of records) {
      for (const ruleRow of rules) {
        const rule: PolicyRule = {
          id: ruleRow.id,
          name: ruleRow.name,
          description: ruleRow.description,
          type: ruleRow.type,
          threshold: ruleRow.threshold,
          windowKind: ruleRow.window_kind,
          windowValue: ruleRow.window_value,
          active: ruleRow.active,
        };

        const { triggered, value } = evaluateRule(rule, personRecords, policy);
        if (!triggered) continue;

        const key = `${personId}::${ruleRow.id}`;
        const handled = handledSet.has(key);
        const handledRow = handledRows.find(
          (h) => h.person_id === personId && h.rule_id === ruleRow.id,
        );

        alerts.push({
          personId,
          ruleId: ruleRow.id,
          ruleName: ruleRow.name,
          ruleType: ruleRow.type,
          currentValue: value,
          threshold: ruleRow.threshold,
          handled,
          handledId: handledRow?.id ?? null,
        });
      }
    }

    return alerts;
  }, [rules, records, handledRows, policy]);
}

export interface AnalysisActions {
  addRule: (rule: Omit<PolicyRule, "id">) => Promise<string>;
  updateRule: (id: string, patch: Partial<PolicyRule>) => Promise<void>;
  deleteRule: (id: string) => Promise<void>;
  handleAlert: (personId: string, ruleId: string, note: string | null) => Promise<void>;
  unhandleAlert: (handledId: string) => Promise<void>;
}

export function useAnalysisActions(): AnalysisActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<AnalysisActions>(() => {
    const addRule: AnalysisActions["addRule"] = async (rule) => {
      const owner = requireOwner();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await sync.mutate("policy_rules", {
        id,
        owner_id: owner,
        name: rule.name,
        description: rule.description,
        type: rule.type,
        threshold: rule.threshold,
        window_kind: rule.windowKind,
        window_value: rule.windowValue,
        active: rule.active,
        sort_order: 0,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
        deleted_at: null,
      });
      return id;
    };

    const updateRule: AnalysisActions["updateRule"] = async (id, patch) => {
      requireOwner();
      const current = await db.policy_rules.get(id);
      if (!current) return;
      await sync.mutate("policy_rules", {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.type !== undefined ? { type: patch.type } : {}),
        ...(patch.threshold !== undefined ? { threshold: patch.threshold } : {}),
        ...(patch.windowKind !== undefined ? { window_kind: patch.windowKind } : {}),
        ...(patch.windowValue !== undefined ? { window_value: patch.windowValue } : {}),
        ...(patch.active !== undefined ? { active: patch.active } : {}),
      });
    };

    const deleteRule: AnalysisActions["deleteRule"] = async (id) => {
      requireOwner();
      const current = await db.policy_rules.get(id);
      if (!current) return;
      await sync.mutate("policy_rules", {
        ...current,
        deleted_at: new Date().toISOString(),
      });
    };

    const handleAlert: AnalysisActions["handleAlert"] = async (personId, ruleId, note) => {
      const owner = requireOwner();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await sync.mutate("policy_alerts_handled", {
        id,
        owner_id: owner,
        person_id: personId,
        rule_id: ruleId,
        handled_through: null,
        note,
        handled_at: now,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
        deleted_at: null,
      });
    };

    const unhandleAlert: AnalysisActions["unhandleAlert"] = async (handledId) => {
      requireOwner();
      const current = await db.policy_alerts_handled.get(handledId);
      if (!current) return;
      await sync.mutate("policy_alerts_handled", {
        ...current,
        deleted_at: new Date().toISOString(),
      });
    };

    return { addRule, updateRule, deleteRule, handleAlert, unhandleAlert };
  }, [requireOwner]);
}
