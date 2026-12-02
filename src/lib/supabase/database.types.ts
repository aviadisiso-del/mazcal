/**
 * הטיפוסים של מסד הנתונים, מקבילים ל-supabase/migrations.
 * כשמשנים את הסכימה צריך לעדכן גם כאן; בדיקות ההרשאות משוות בין השניים.
 */

export type RoleKey =
  | "chair"
  | "vice_chair"
  | "secretary_general"
  | "youth_chair"
  | "ethics_chair"
  | "spokesperson_chair"
  | "comptroller";

export type AttendanceStatus =
  | "present"
  | "late"
  | "early_leave"
  | "absent"
  | "no_answer"
  | "uncertain"
  | "unset";

export type GroupAutoRule = "all" | "officers";

export type PolicyRuleType =
  | "unjustified_absence_streak"
  | "unjustified_absence_total"
  | "justified_absence_total"
  | "justified_absence_ethics"
  | "unjustified_late_total"
  | "justified_late_total"
  | "unjustified_leave_total"
  | "justified_leave_total";

export type PolicyWindowKind = "meetings" | "months";
export type ShareContent = "all" | "coming" | "not_coming";
export type TransferStatus = "pending" | "accepted" | "declined" | "cancelled";
export type LateOverThresholdMode = "absence_justified" | "late_justified";

/** עמודות שהשרת ממלא בעצמו ולכן אינן חובה בהוספה. */
type Managed = "created_at" | "updated_at" | "client_updated_at" | "deleted_at" | "id";

type Insertable<T> = Omit<T, Extract<keyof T, Managed>> &
  Partial<Pick<T, Extract<keyof T, Managed>>>;

interface Synced {
  created_at: string;
  updated_at: string;
  client_updated_at: string;
}

interface SoftDeleted {
  deleted_at: string | null;
}

export interface ProfileRow {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AccountShareRow {
  owner_id: string;
  grantee_id: string;
  can_edit: boolean;
  created_at: string;
}

export interface SettingsRow extends Synced {
  owner_id: string;
  late_threshold_minutes: number | null;
  late_over_threshold_mode: LateOverThresholdMode;
  report_show_totals: boolean;
  guide_seen: boolean;
}

export interface PersonRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  sort_order: number;
}

export interface PersonRoleRow extends Synced, SoftDeleted {
  person_id: string;
  role: RoleKey;
  owner_id: string;
}

export interface GroupRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  system_key: string | null;
  name: string;
  auto_rule: GroupAutoRule | null;
  sort_order: number;
}

export interface GroupMemberRow extends Synced, SoftDeleted {
  group_id: string;
  person_id: string;
  owner_id: string;
  auto: boolean;
}

export interface ImportBatchRow {
  id: string;
  owner_id: string;
  filename: string;
  stats: Record<string, unknown>;
  created_at: string;
  undone_at: string | null;
}

export interface MeetingRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  group_id: string;
  name: string;
  date: string;
  notes: string | null;
  import_batch_id: string | null;
  import_key: string | null;
}

export interface AttendanceRow extends Synced {
  id: string;
  owner_id: string;
  meeting_id: string;
  person_id: string;
  status: AttendanceStatus;
  justified: boolean | null;
  late_minutes: number | null;
  leave_time: string | null;
  arrived: boolean | null;
  reason: string | null;
  notes: string | null;
  late_counts_as_absence: boolean;
  source_label: string | null;
}

export interface DraftRow extends Synced {
  owner_id: string;
  group_id: string;
  name: string | null;
  date: string | null;
  notes: string | null;
}

export interface DraftAttendanceRow extends Synced {
  owner_id: string;
  group_id: string;
  person_id: string;
  status: AttendanceStatus;
  justified: boolean | null;
  late_minutes: number | null;
  leave_time: string | null;
  arrived: boolean | null;
  reason: string | null;
  notes: string | null;
}

export interface PolicyRuleRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  name: string;
  description: string | null;
  type: PolicyRuleType;
  threshold: number;
  window_kind: PolicyWindowKind;
  window_value: number;
  active: boolean;
  sort_order: number;
}

export interface PolicyAlertHandledRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  person_id: string;
  rule_id: string;
  handled_through: string | null;
  note: string | null;
  handled_at: string;
}

export interface ChecklistRow extends Synced, SoftDeleted {
  id: string;
  owner_id: string;
  name: string;
  group_id: string | null;
  sort_order: number;
}

export interface ChecklistItemRow extends Synced {
  checklist_id: string;
  person_id: string;
  owner_id: string;
  checked: boolean;
}

export interface ShareLinkRow {
  id: string;
  owner_id: string;
  token_hash: string;
  label: string | null;
  group_id: string | null;
  content: ShareContent;
  can_edit: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface AccountTransferRow {
  id: string;
  from_user: string;
  to_user: string;
  status: TransferStatus;
  created_at: string;
  responded_at: string | null;
}

type TableDef<Row> = {
  Row: Row;
  Insert: Insertable<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<ProfileRow>;
      account_shares: TableDef<AccountShareRow>;
      settings: TableDef<SettingsRow>;
      people: TableDef<PersonRow>;
      person_roles: TableDef<PersonRoleRow>;
      groups: TableDef<GroupRow>;
      group_members: TableDef<GroupMemberRow>;
      import_batches: TableDef<ImportBatchRow>;
      meetings: TableDef<MeetingRow>;
      attendance: TableDef<AttendanceRow>;
      drafts: TableDef<DraftRow>;
      draft_attendance: TableDef<DraftAttendanceRow>;
      policy_rules: TableDef<PolicyRuleRow>;
      policy_alerts_handled: TableDef<PolicyAlertHandledRow>;
      checklists: TableDef<ChecklistRow>;
      checklist_items: TableDef<ChecklistItemRow>;
      share_links: TableDef<ShareLinkRow>;
      account_transfers: TableDef<AccountTransferRow>;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: {
      role_key: RoleKey;
      attendance_status: AttendanceStatus;
      group_auto_rule: GroupAutoRule;
      policy_rule_type: PolicyRuleType;
      policy_window_kind: PolicyWindowKind;
      share_content: ShareContent;
      transfer_status: TransferStatus;
      late_over_threshold_mode: LateOverThresholdMode;
    };
    CompositeTypes: Record<never, never>;
  };
}

/** כל שמות הטבלאות, לבדיקות שמוודאות שהסכימה והטיפוסים לא נפרדו. */
export const TABLE_NAMES = [
  "profiles",
  "account_shares",
  "settings",
  "people",
  "person_roles",
  "groups",
  "group_members",
  "import_batches",
  "meetings",
  "attendance",
  "drafts",
  "draft_attendance",
  "policy_rules",
  "policy_alerts_handled",
  "checklists",
  "checklist_items",
  "share_links",
  "account_transfers",
] as const satisfies ReadonlyArray<keyof Database["public"]["Tables"]>;
