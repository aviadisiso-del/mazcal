import { useCallback, useMemo } from "react";

import { db } from "@/lib/db/local";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { RoleKey } from "@/domain/roles";

function newId(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

export interface DataActions {
  // אנשים
  addPerson: (name: string, phone?: string | null) => Promise<string>;
  updatePerson: (id: string, patch: { name?: string; phone?: string | null }) => Promise<void>;
  deletePerson: (id: string) => Promise<void>;
  restorePerson: (id: string) => Promise<void>;
  reorderPeople: (orderedIds: string[]) => Promise<void>;
  setPersonRole: (personId: string, role: RoleKey, has: boolean) => Promise<void>;

  // קבוצות
  addGroup: (name: string) => Promise<string>;
  updateGroup: (id: string, patch: { name?: string }) => Promise<void>;
  deleteGroup: (id: string) => Promise<void>;
  restoreGroup: (id: string) => Promise<void>;
  reorderGroups: (orderedIds: string[]) => Promise<void>;
  setGroupMembership: (groupId: string, personId: string, isMember: boolean) => Promise<void>;
}

/** כל פעולות הכתיבה, קשורות למשתמש המחובר. */
export function useDataActions(): DataActions {
  const { user } = useAuth();
  const ownerId = user?.id ?? null;

  const requireOwner = useCallback((): string => {
    if (!ownerId) throw new Error("אין משתמש מחובר");
    return ownerId;
  }, [ownerId]);

  return useMemo<DataActions>(() => {
    // ───────── אנשים ─────────

    const addPerson = async (name: string, phone: string | null = null): Promise<string> => {
      const owner_id = requireOwner();
      const people = await db.people.toArray();
      const maxOrder = people.reduce((max, person) => Math.max(max, person.sort_order), -1);
      const id = newId();

      await sync.mutate("people", {
        id,
        owner_id,
        name: name.trim(),
        phone: phone?.trim() || null,
        sort_order: maxOrder + 1,
        created_at: nowIso(),
        deleted_at: null,
      });
      return id;
    };

    const updatePerson = async (
      id: string,
      patch: { name?: string; phone?: string | null },
    ): Promise<void> => {
      const current = await db.people.get(id);
      if (!current) return;
      await sync.mutate("people", {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone?.trim() || null } : {}),
      });
    };

    const deletePerson = async (id: string): Promise<void> => {
      const current = await db.people.get(id);
      if (!current) return;
      await sync.mutate("people", { ...current, deleted_at: nowIso() });
    };

    const restorePerson = async (id: string): Promise<void> => {
      const current = await db.people.get(id);
      if (!current) return;
      await sync.mutate("people", { ...current, deleted_at: null });
    };

    const reorderPeople = async (orderedIds: string[]): Promise<void> => {
      const existing = await db.people.bulkGet(orderedIds);
      const rows = existing
        .map((person, index) => (person ? { ...person, sort_order: index } : null))
        .filter((row): row is NonNullable<typeof row> => row !== null);
      await sync.mutateMany("people", rows);
    };

    const setPersonRole = async (
      personId: string,
      role: RoleKey,
      has: boolean,
    ): Promise<void> => {
      const owner_id = requireOwner();
      const existing = await db.person_roles.get([personId, role]);
      await sync.mutate("person_roles", {
        ...(existing ?? { person_id: personId, role, owner_id, created_at: nowIso() }),
        person_id: personId,
        role,
        owner_id,
        deleted_at: has ? null : nowIso(),
      });
    };

    // ───────── קבוצות ─────────

    const addGroup = async (name: string): Promise<string> => {
      const owner_id = requireOwner();
      const groups = await db.groups.toArray();
      const maxOrder = groups.reduce((max, group) => Math.max(max, group.sort_order), -1);
      const id = newId();

      await sync.mutate("groups", {
        id,
        owner_id,
        system_key: null,
        name: name.trim(),
        auto_rule: null,
        sort_order: maxOrder + 1,
        created_at: nowIso(),
        deleted_at: null,
      });
      return id;
    };

    const updateGroup = async (id: string, patch: { name?: string }): Promise<void> => {
      const current = await db.groups.get(id);
      if (!current) return;
      await sync.mutate("groups", {
        ...current,
        ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
      });
    };

    const deleteGroup = async (id: string): Promise<void> => {
      const current = await db.groups.get(id);
      if (!current) return;
      if (current.system_key) throw new Error("אי אפשר למחוק קבוצה קבועה");
      await sync.mutate("groups", { ...current, deleted_at: nowIso() });
    };

    const restoreGroup = async (id: string): Promise<void> => {
      const current = await db.groups.get(id);
      if (!current) return;
      await sync.mutate("groups", { ...current, deleted_at: null });
    };

    const reorderGroups = async (orderedIds: string[]): Promise<void> => {
      const existing = await db.groups.bulkGet(orderedIds);
      const rows = existing
        .map((group, index) => (group ? { ...group, sort_order: index } : null))
        .filter((row): row is NonNullable<typeof row> => row !== null);
      await sync.mutateMany("groups", rows);
    };

    const setGroupMembership = async (
      groupId: string,
      personId: string,
      isMember: boolean,
    ): Promise<void> => {
      const owner_id = requireOwner();
      const existing = await db.group_members.get([groupId, personId]);
      await sync.mutate("group_members", {
        ...(existing ?? {
          group_id: groupId,
          person_id: personId,
          owner_id,
          auto: false,
          created_at: nowIso(),
        }),
        group_id: groupId,
        person_id: personId,
        owner_id,
        auto: false,
        deleted_at: isMember ? null : nowIso(),
      });
    };

    return {
      addPerson,
      updatePerson,
      deletePerson,
      restorePerson,
      reorderPeople,
      setPersonRole,
      addGroup,
      updateGroup,
      deleteGroup,
      restoreGroup,
      reorderGroups,
      setGroupMembership,
    };
  }, [requireOwner]);
}
