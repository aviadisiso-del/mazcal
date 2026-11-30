import { useCallback, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { ChecklistRow, ChecklistItemRow, PersonRow } from "@/lib/supabase/database.types";

export interface ChecklistView extends ChecklistRow {
  checkedCount: number;
  totalCount: number;
}

export interface ChecklistPersonView {
  personId: string;
  personName: string;
  checked: boolean;
}

export function useChecklists(): ChecklistView[] | undefined {
  return useLiveQuery(async () => {
    const lists = await db.checklists.filter((c) => !c.deleted_at).toArray();
    const people = await db.people.filter((p) => !p.deleted_at).toArray();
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
        const relevantPeople = list.group_id
          ? people.filter((p) => true) // group filtering done at member level
          : people;

        return {
          ...list,
          checkedCount: listItems.filter((i) => i.checked).length,
          totalCount: relevantPeople.length,
        };
      })
      .sort((a, b) => a.sort_order - b.sort_order);
  }, []);
}

export function useChecklistPeople(
  checklistId: string | undefined,
): ChecklistPersonView[] | undefined {
  return useLiveQuery(async () => {
    if (!checklistId) return [];
    const people = await db.people.filter((p) => !p.deleted_at).toArray();
    const items = await db.checklist_items
      .where("checklist_id")
      .equals(checklistId)
      .toArray();

    const checkedSet = new Set(items.filter((i) => i.checked).map((i) => i.person_id));

    return people
      .map((p) => ({
        personId: p.id,
        personName: p.name,
        checked: checkedSet.has(p.id),
      }))
      .sort((a, b) => a.personName.localeCompare(b.personName, "he"));
  }, [checklistId]);
}

export interface ChecklistActions {
  addChecklist: (name: string, groupId: string | null) => Promise<string>;
  deleteChecklist: (id: string) => Promise<void>;
  renameChecklist: (id: string, name: string) => Promise<void>;
  togglePerson: (checklistId: string, personId: string, checked: boolean) => Promise<void>;
  checkAll: (checklistId: string) => Promise<void>;
  uncheckAll: (checklistId: string) => Promise<void>;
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

    const checkAll: ChecklistActions["checkAll"] = async (checklistId) => {
      const owner = requireOwner();
      const people = await db.people.filter((p) => !p.deleted_at).toArray();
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

    const uncheckAll: ChecklistActions["uncheckAll"] = async (checklistId) => {
      const owner = requireOwner();
      const people = await db.people.filter((p) => !p.deleted_at).toArray();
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

    return { addChecklist, deleteChecklist, renameChecklist, togglePerson, checkAll, uncheckAll };
  }, [requireOwner]);
}
