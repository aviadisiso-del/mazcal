import Dexie, { type EntityTable } from "dexie";

import type {
  AttendanceRow,
  ChecklistItemRow,
  ChecklistRow,
  DraftAttendanceRow,
  DraftRow,
  GroupMemberRow,
  GroupRow,
  ImportBatchRow,
  MeetingRow,
  PersonRoleRow,
  PersonRow,
  PolicyAlertHandledRow,
  PolicyRuleRow,
  SettingsRow,
} from "@/lib/supabase/database.types";

import { SYNCED_TABLES, type SyncedTableName } from "./tables";

/** טבלאות שנשלחות לשרת דרך התור, בלי להתסנכרן חזרה. */
export type OutboxTable = SyncedTableName | "import_batches";

/** פעולה שממתינה להעלאה לשרת. נשמרת בסדר שבו בוצעה. */
export interface OutboxEntry {
  seq?: number;
  table: OutboxTable;
  /** השורה המלאה כפי שהיא אמורה להיראות אחרי הפעולה */
  row: Record<string, unknown>;
  createdAt: number;
  attempts: number;
  lastError?: string;
}

/** ערכים קטנים של מצב הסנכרון: מתי משכנו לאחרונה כל טבלה. */
export interface MetaEntry {
  key: string;
  value: string;
}

export class MazcalDatabase extends Dexie {
  settings!: EntityTable<SettingsRow, "owner_id">;
  people!: EntityTable<PersonRow, "id">;
  person_roles!: Dexie.Table<PersonRoleRow, [string, string]>;
  groups!: EntityTable<GroupRow, "id">;
  group_members!: Dexie.Table<GroupMemberRow, [string, string]>;
  meetings!: EntityTable<MeetingRow, "id">;
  attendance!: EntityTable<AttendanceRow, "id">;
  drafts!: Dexie.Table<DraftRow, [string, string]>;
  draft_attendance!: Dexie.Table<DraftAttendanceRow, [string, string, string]>;
  policy_rules!: EntityTable<PolicyRuleRow, "id">;
  policy_alerts_handled!: EntityTable<PolicyAlertHandledRow, "id">;
  checklists!: EntityTable<ChecklistRow, "id">;
  checklist_items!: Dexie.Table<ChecklistItemRow, [string, string]>;
  import_batches!: EntityTable<ImportBatchRow, "id">;

  outbox!: EntityTable<OutboxEntry, "seq">;
  meta!: EntityTable<MetaEntry, "key">;

  constructor() {
    super("mazcal");

    const stores: Record<string, string> = {
      outbox: "++seq, table, createdAt",
      meta: "key",
      import_batches: "id, owner_id, created_at, undone_at",
    };
    for (const def of Object.values(SYNCED_TABLES)) {
      stores[def.name] = def.dexie;
    }

    this.version(1).stores(stores);
  }

  /** מוחק הכול. בשימוש ביציאה מהחשבון, כדי שלא יישארו נתונים של משתמש קודם. */
  async wipe(): Promise<void> {
    await this.transaction("rw", this.tables, async () => {
      await Promise.all(this.tables.map((table) => table.clear()));
    });
  }
}

export const db = new MazcalDatabase();

/** גישה לטבלה לפי שם, עם טיפוס רופף — לשימוש מנוע הסנכרון בלבד. */
export function tableOf(name: OutboxTable): Dexie.Table<Record<string, unknown>, unknown> {
  return db.table(name) as unknown as Dexie.Table<Record<string, unknown>, unknown>;
}
