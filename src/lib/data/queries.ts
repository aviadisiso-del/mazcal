import { useLiveQuery } from "dexie-react-hooks";

import { db } from "@/lib/db/local";
import { sortPeople, type RoleKey } from "@/domain/roles";
import type {
  GroupRow,
  PersonRow,
  SettingsRow,
} from "@/lib/supabase/database.types";

export interface PersonView extends PersonRow {
  roles: RoleKey[];
}

export interface GroupView extends GroupRow {
  /** כמה אנשים בקבוצה עכשיו */
  memberCount: number;
}

/** כל האנשים, ממוינים לפי בכירות ואחר כך לפי הסדר הידני. */
export function usePeople(options: { includeDeleted?: boolean } = {}): PersonView[] | undefined {
  const includeDeleted = options.includeDeleted ?? false;

  return useLiveQuery(async () => {
    const [people, roleRows] = await Promise.all([
      db.people.toArray(),
      db.person_roles.toArray(),
    ]);

    const rolesByPerson = new Map<string, RoleKey[]>();
    for (const row of roleRows) {
      if (row.deleted_at) continue;
      const list = rolesByPerson.get(row.person_id);
      if (list) list.push(row.role);
      else rolesByPerson.set(row.person_id, [row.role]);
    }

    const visible = includeDeleted ? people : people.filter((person) => !person.deleted_at);
    return sortPeople(
      visible.map((person) => ({ ...person, roles: rolesByPerson.get(person.id) ?? [] })),
    );
  }, [includeDeleted]);
}

/** אנשים שנמחקו, לשחזור. */
export function useDeletedPeople(): PersonView[] | undefined {
  return useLiveQuery(async () => {
    const people = await db.people.filter((person) => Boolean(person.deleted_at)).toArray();
    return people
      .map((person) => ({ ...person, roles: [] as RoleKey[] }))
      .sort((a, b) => (b.deleted_at ?? "").localeCompare(a.deleted_at ?? ""));
  }, []);
}

export function usePerson(personId: string | undefined): PersonView | undefined {
  return useLiveQuery(async () => {
    if (!personId) return undefined;
    const person = await db.people.get(personId);
    if (!person) return undefined;
    const roles = await db.person_roles.where("person_id").equals(personId).toArray();
    return {
      ...person,
      roles: roles.filter((row) => !row.deleted_at).map((row) => row.role),
    };
  }, [personId]);
}

/**
 * חברות בקבוצה מחושבת מהכלל ולא מהטבלה:
 * מליאה = כל האנשים, מזכירות = כל מי שיש לו תפקיד, והשאר לפי השיוכים.
 * כך התצוגה נכונה מיד גם בלי רשת, בלי לחכות לשרת.
 */
export async function membersOfGroup(group: GroupRow): Promise<string[]> {
  const people = await db.people.filter((person) => !person.deleted_at).toArray();
  const ids = new Set(people.map((person) => person.id));

  if (group.auto_rule === "all") return [...ids];

  if (group.auto_rule === "officers") {
    const roles = await db.person_roles.toArray();
    const officers = new Set(
      roles.filter((row) => !row.deleted_at && ids.has(row.person_id)).map((row) => row.person_id),
    );
    return [...officers];
  }

  const members = await db.group_members.where("group_id").equals(group.id).toArray();
  return members
    .filter((row) => !row.deleted_at && ids.has(row.person_id))
    .map((row) => row.person_id);
}

export function useGroups(): GroupView[] | undefined {
  return useLiveQuery(async () => {
    const groups = (await db.groups.toArray())
      .filter((group) => !group.deleted_at)
      .sort((a, b) => a.sort_order - b.sort_order);

    const counts = await Promise.all(groups.map((group) => membersOfGroup(group)));
    return groups.map((group, index) => ({
      ...group,
      memberCount: counts[index]?.length ?? 0,
    }));
  }, []);
}

export function useGroup(groupKeyOrId: string | undefined): GroupRow | undefined {
  return useLiveQuery(async () => {
    if (!groupKeyOrId) return undefined;
    const bySystemKey = await db.groups.where("system_key").equals(groupKeyOrId).first();
    if (bySystemKey && !bySystemKey.deleted_at) return bySystemKey;
    const byId = await db.groups.get(groupKeyOrId);
    return byId && !byId.deleted_at ? byId : undefined;
  }, [groupKeyOrId]);
}

/** האנשים של קבוצה, ממוינים כמו בכל מקום אחר. */
export function useGroupMembers(group: GroupRow | undefined): PersonView[] | undefined {
  return useLiveQuery(async () => {
    if (!group) return [];
    const [memberIds, people, roleRows] = await Promise.all([
      membersOfGroup(group),
      db.people.toArray(),
      db.person_roles.toArray(),
    ]);

    const inGroup = new Set(memberIds);
    const rolesByPerson = new Map<string, RoleKey[]>();
    for (const row of roleRows) {
      if (row.deleted_at) continue;
      const list = rolesByPerson.get(row.person_id);
      if (list) list.push(row.role);
      else rolesByPerson.set(row.person_id, [row.role]);
    }

    return sortPeople(
      people
        .filter((person) => !person.deleted_at && inGroup.has(person.id))
        .map((person) => ({ ...person, roles: rolesByPerson.get(person.id) ?? [] })),
    );
  }, [group?.id, group?.auto_rule]);
}

/** האם אדם משויך ידנית לקבוצה (לקבוצות ללא כלל אוטומטי). */
export function useManualMemberIds(groupId: string | undefined): Set<string> | undefined {
  return useLiveQuery(async () => {
    if (!groupId) return new Set<string>();
    const rows = await db.group_members.where("group_id").equals(groupId).toArray();
    return new Set(rows.filter((row) => !row.deleted_at).map((row) => row.person_id));
  }, [groupId]);
}

export function useSettings(): SettingsRow | undefined {
  return useLiveQuery(async () => (await db.settings.toArray())[0], []);
}
