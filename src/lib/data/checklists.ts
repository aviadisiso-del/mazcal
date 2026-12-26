import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import { membersOfGroup } from "./queries";
import { sortPeople } from "@/domain/roles";
import type { ChecklistRow, ChecklistItemRow } from "@/lib/supabase/database.types";

export interface ChecklistView extends ChecklistRow {
  checkedCount: number;
  totalCount: number;
  /** מתי הוצמדה למעלה, או null אם לא מוצמדת. */
  pinnedAt: Date | null;
}

export interface PinnedChecklistView extends ChecklistView {
  groupKey: string;
  groupName: string;
}

// A pinned list stores minus its pin time in Unix seconds in sort_order, so no schema change is needed.
export function pinnedAtOf(sortOrder: number): Date | null {
  return sortOrder < 0 ? new Date(-sortOrder * 1000) : null;
}

/** כל הרשימות המוצמדות שעוד לא הושלמו, מכל הקבוצות. */
export function usePinnedChecklists(): PinnedChecklistView[] | undefined {
  return useLiveQuery(async () => {
    const lists = await db.checklists.filter((c) => !c.deleted_at && c.sort_order < 0).toArray();
    const result: PinnedChecklistView[] = [];
    for (const list of lists) {
      if (!list.group_id) continue;
      const group = await db.groups.get(list.group_id);
      if (!group || group.deleted_at) continue;
      const memberIds = new Set(await membersOfGroup(group));
      const items = await db.checklist_items.where("checklist_id").equals(list.id).toArray();
      const checkedCount = items.filter((i) => i.checked && memberIds.has(i.person_id)).length;
      if (checkedCount >= memberIds.size) continue;
      result.push({
        ...list,
        checkedCount,
        totalCount: memberIds.size,
        pinnedAt: pinnedAtOf(list.sort_order),
        groupKey: group.system_key ?? group.id,
        groupName: group.name,
      });
    }
    return result.sort((a, b) => a.sort_order - b.sort_order);
  }, []);
}

export interface ChecklistPersonView {
  personId: string;
  personName: string;
  checked: boolean;
}

export function useChecklists(groupId: string | undefined): ChecklistView[] | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return [];

    const group = await db.groups.get(groupId);
    if (!group || group.deleted_at) return [];

    const memberIds = new Set(await membersOfGroup(group));

    const lists = await db.checklists
      .filter((c) => !c.deleted_at && c.group_id === groupId)
      .toArray();

    const items = await db.checklist_items.toArray();

    const itemsByList = new Map<string, ChecklistItemRow[]>();
    for (const item of items) {
      const arr = itemsByList.get(item.checklist_id) ?? [];
      arr.push(item);
      itemsByList.set(item.checklist_id, arr);
    }

    return lists
      .map((list) => {
        const listItems = itemsByList.get(list.id) ?? [];
        return {
          ...list,
          checkedCount: listItems.filter((i) => i.checked && memberIds.has(i.person_id)).length,
          totalCount: memberIds.size,
          pinnedAt: pinnedAtOf(list.sort_order),
        };
      })
      .sort((a, b) => a.sort_order - b.sort_order || b.created_at.localeCompare(a.created_at));
  }, [groupId]);
}

export function useChecklistPeople(
  checklistId: string | undefined,
  groupId: string | undefined,
): ChecklistPersonView[] | undefined {
  return useLiveQuery(async () => {
    if (!checklistId || !groupId) return [];

    const group = await db.groups.get(groupId);
    if (!group || group.deleted_at) return [];

    const [memberIds, people, roleRows, items] = await Promise.all([
      membersOfGroup(group),
      db.people.filter((p) => !p.deleted_at).toArray(),
      db.person_roles.toArray(),
      db.checklist_items.where("checklist_id").equals(checklistId).toArray(),
    ]);

    const memberSet = new Set(memberIds);
    const checkedSet = new Set(items.filter((i) => i.checked).map((i) => i.person_id));

    const rolesByPerson = new Map<string, string[]>();
    for (const row of roleRows) {
      const list = rolesByPerson.get(row.person_id) ?? [];
      list.push(row.role);
      rolesByPerson.set(row.person_id, list);
    }

    const sorted = sortPeople(
      people
        .filter((p) => memberSet.has(p.id))
        .map((p) => ({ ...p, roles: rolesByPerson.get(p.id) ?? [] })),
    );

    return sorted.map((p) => ({
      personId: p.id,
      personName: p.name,
      checked: checkedSet.has(p.id),
    }));
  }, [checklistId, groupId]);
}

export interface ChecklistActions {
  addChecklist: (name: string, groupId: string | null) => Promise<string>;
  deleteChecklist: (id: string) => Promise<void>;
  renameChecklist: (id: string, name: string) => Promise<void>;
  togglePerson: (checklistId: string, personId: string, checked: boolean) => Promise<void>;
  checkAll: (checklistId: string, groupId: string) => Promise<void>;
  uncheckAll: (checklistId: string, groupId: string) => Promise<void>;
  setPinned: (id: string, pinned: boolean) => Promise<void>;
}

export function useChecklistActions(): ChecklistActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<ChecklistActions>(() => {
    const addChecklist: ChecklistActions["addChecklist"] = async (name, groupId) => {
      const owner = requireOwner();
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      await sync.mutate("checklists", {
        id,
        owner_id: owner,
        name: name.trim(),
        group_id: groupId,
        sort_order: 0,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
        deleted_at: null,
      });
      return id;
    };

    const deleteChecklist: ChecklistActions["deleteChecklist"] = async (id) => {
      requireOwner();
      const current = await db.checklists.get(id);
      if (!current) return;
      await sync.mutate("checklists", {
        ...current,
        deleted_at: new Date().toISOString(),
      });
    };

    const renameChecklist: ChecklistActions["renameChecklist"] = async (id, name) => {
      requireOwner();
      const current = await db.checklists.get(id);
      if (!current) return;
      await sync.mutate("checklists", { ...current, name: name.trim() });
    };

    const togglePerson: ChecklistActions["togglePerson"] = async (checklistId, personId, checked) => {
      const owner = requireOwner();
      const now = new Date().toISOString();
      await sync.mutate("checklist_items", {
        checklist_id: checklistId,
        person_id: personId,
        owner_id: owner,
        checked,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
      });
    };

    const checkAll: ChecklistActions["checkAll"] = async (checklistId, groupId) => {
      const owner = requireOwner();
      const group = await db.groups.get(groupId);
      if (!group) return;
      const memberIds = await membersOfGroup(group);
      const people = await db.people.filter((p) => !p.deleted_at && memberIds.includes(p.id)).toArray();
      const now = new Date().toISOString();
      const rows = people.map((p) => ({
        checklist_id: checklistId,
        person_id: p.id,
        owner_id: owner,
        checked: true,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
      }));
      await sync.mutateMany("checklist_items", rows);
    };

    const uncheckAll: ChecklistActions["uncheckAll"] = async (checklistId, groupId) => {
      const owner = requireOwner();
      const group = await db.groups.get(groupId);
      if (!group) return;
      const memberIds = await membersOfGroup(group);
      const people = await db.people.filter((p) => !p.deleted_at && memberIds.includes(p.id)).toArray();
      const now = new Date().toISOString();
      const rows = people.map((p) => ({
        checklist_id: checklistId,
        person_id: p.id,
        owner_id: owner,
        checked: false,
        created_at: now,
        updated_at: now,
        client_updated_at: now,
      }));
      await sync.mutateMany("checklist_items", rows);
    };

    const setPinned: ChecklistActions["setPinned"] = async (id, pinned) => {
      requireOwner();
      const current = await db.checklists.get(id);
      if (!current) return;
      await sync.mutate("checklists", {
        ...current,
        sort_order: pinned ? -Math.floor(Date.now() / 1000) : 0,
      });
    };

    return { addChecklist, deleteChecklist, renameChecklist, togglePerson, checkAll, uncheckAll, setPinned };
  }, [requireOwner]);
}
