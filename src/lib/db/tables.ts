import type { Database } from "@/lib/supabase/database.types";

export type TableName = keyof Database["public"]["Tables"];

/** הטבלאות שמשוכפלות למכשיר ומסתנכרנות. לא כולן: profiles ו-share_links נקראות ישירות. */
export const SYNCED_TABLE_NAMES = [
  "settings",
  "people",
  "person_roles",
  "groups",
  "group_members",
  "meetings",
  "attendance",
  "drafts",
  "draft_attendance",
  "policy_rules",
  "policy_alerts_handled",
  "checklists",
  "checklist_items",
] as const;

export type SyncedTableName = (typeof SYNCED_TABLE_NAMES)[number];

export interface SyncedTableDef {
  name: SyncedTableName;
  /** מפתח ראשי. יותר מעמודה אחת = מפתח מורכב. */
  pk: readonly string[];
  /** סכימת Dexie: מפתח ראשי ואחריו אינדקסים */
  dexie: string;
  /** האם יש deleted_at. בלי זה, מחיקה היא פעולה שלא קיימת בטבלה. */
  softDelete: boolean;
}

export const SYNCED_TABLES: Readonly<Record<SyncedTableName, SyncedTableDef>> = {
  settings: {
    name: "settings",
    pk: ["owner_id"],
    dexie: "owner_id, updated_at",
    softDelete: false,
  },
  people: {
    name: "people",
    pk: ["id"],
    dexie: "id, owner_id, updated_at, deleted_at, sort_order",
    softDelete: true,
  },
  person_roles: {
    name: "person_roles",
    pk: ["person_id", "role"],
    dexie: "[person_id+role], person_id, role, updated_at, deleted_at",
    softDelete: true,
  },
  groups: {
    name: "groups",
    pk: ["id"],
    dexie: "id, system_key, updated_at, deleted_at, sort_order",
    softDelete: true,
  },
  group_members: {
    name: "group_members",
    pk: ["group_id", "person_id"],
    dexie: "[group_id+person_id], group_id, person_id, updated_at, deleted_at",
    softDelete: true,
  },
  meetings: {
    name: "meetings",
    pk: ["id"],
    dexie: "id, group_id, date, import_batch_id, updated_at, deleted_at",
    softDelete: true,
  },
  attendance: {
    name: "attendance",
    pk: ["id"],
    dexie: "id, meeting_id, person_id, [meeting_id+person_id], updated_at",
    softDelete: false,
  },
  drafts: {
    name: "drafts",
    pk: ["owner_id", "group_id"],
    dexie: "[owner_id+group_id], group_id, updated_at",
    softDelete: false,
  },
  draft_attendance: {
    name: "draft_attendance",
    pk: ["owner_id", "group_id", "person_id"],
    dexie: "[owner_id+group_id+person_id], group_id, person_id, updated_at",
    softDelete: false,
  },
  policy_rules: {
    name: "policy_rules",
    pk: ["id"],
    dexie: "id, updated_at, deleted_at, sort_order",
    softDelete: true,
  },
  policy_alerts_handled: {
    name: "policy_alerts_handled",
    pk: ["id"],
    dexie: "id, person_id, rule_id, [person_id+rule_id], updated_at, deleted_at",
    softDelete: true,
  },
  checklists: {
    name: "checklists",
    pk: ["id"],
    dexie: "id, group_id, updated_at, deleted_at, sort_order",
    softDelete: true,
  },
  checklist_items: {
    name: "checklist_items",
    pk: ["checklist_id", "person_id"],
    dexie: "[checklist_id+person_id], checklist_id, person_id, updated_at",
    softDelete: false,
  },
};

/** המחרוזת ש-supabase צריך כדי לדעת על מה להתנגש ב-upsert. */
export function onConflictOf(table: SyncedTableName): string {
  return SYNCED_TABLES[table].pk.join(",");
}

/** מפתח Dexie לשורה: ערך בודד, או מערך למפתח מורכב. */
export function keyOf(table: SyncedTableName, row: Record<string, unknown>): unknown {
  const { pk } = SYNCED_TABLES[table];
  if (pk.length === 1) return row[pk[0] as string];
  return pk.map((field) => row[field]);
}
