import type {
  AttendanceStatus,
  LateOverThresholdMode,
} from "@/lib/supabase/database.types";

export type { AttendanceStatus };

/**
 * שש האפשרויות שמסמנים בהן אדם בישיבה.
 * הסדר כאן הוא הסדר שבו הכפתורים מופיעים על המסך.
 */
export const STATUS_ORDER = [
  "present",
  "late",
  "early_leave",
  "uncertain",
  "absent",
  "no_answer",
  "unset",
] as const satisfies readonly AttendanceStatus[];

export const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: "מגיע/ה",
  late: "מאחר/ת",
  early_leave: "יוצא/ת מוקדם",
  uncertain: "לא בטוח/ה",
  absent: "לא מגיע/ה",
  no_answer: "אי מענה",
  unset: "לא נקבע",
};

/** קיצור לכפתורים בטלפון, שבהם אין מקום למילה מלאה. */
export const STATUS_SHORT: Record<AttendanceStatus, string> = {
  present: "מגיע/ה",
  late: "מאחר/ת",
  early_leave: "יוצא/ת",
  uncertain: "לא בטוח/ה",
  absent: "לא מגיע/ה",
  no_answer: "אי מענה",
  unset: "לא נקבע",
};

/**
 * אחת עשרה התוויות של הייצוא לאקסל. אלה בדיוק הערכים שמופיעים בתאים
 * ובמקרא, ואסור לשנות אותם: הם חוזה בין האפליקציה לקבצים הקיימים.
 */
export const EXCEL_LABELS = [
  "נוכחות",
  "איחור מוצדק",
  "איחור לא מוצדק",
  "איחור (חיסור מוצדק)",
  "איחור (חיסור לא מוצדק)",
  "חיסור מוצדק",
  "חיסור לא מוצדק",
  "יציאה מוצדקת",
  "יציאה לא מוצדקת",
  "אי מענה (הגיע)",
  "אי מענה (לא הגיע)",
] as const;

export type ExcelLabel = (typeof EXCEL_LABELS)[number];

/** צבעי המקרא, בדיוק כפי שהם בקבצים הקיימים. */
export const LABEL_COLORS: Record<ExcelLabel, { fill: string; text: string }> = {
  נוכחות: { fill: "92D050", text: "000000" },
  "איחור מוצדק": { fill: "FFFF00", text: "000000" },
  "איחור לא מוצדק": { fill: "FFC000", text: "000000" },
  "איחור (חיסור מוצדק)": { fill: "E26B0A", text: "000000" },
  "איחור (חיסור לא מוצדק)": { fill: "C00000", text: "FFFFFF" },
  "חיסור מוצדק": { fill: "FF99CC", text: "000000" },
  "חיסור לא מוצדק": { fill: "FF0000", text: "FFFFFF" },
  "יציאה מוצדקת": { fill: "00B0F0", text: "000000" },
  "יציאה לא מוצדקת": { fill: "7030A0", text: "FFFFFF" },
  "אי מענה (הגיע)": { fill: "A9D08E", text: "000000" },
  "אי מענה (לא הגיע)": { fill: "BFBFBF", text: "000000" },
};

/** מצב הסימון של אדם אחד. זהה לשדות שבמסד, בלי מזהים. */
export interface AttendanceEntry {
  status: AttendanceStatus;
  justified?: boolean | null;
  late_minutes?: number | null;
  leave_time?: string | null;
  /** לאי מענה: האם הגיע בפועל */
  arrived?: boolean | null;
  reason?: string | null;
  notes?: string | null;
  /** התווית המקורית, כשהרשומה הגיעה מייבוא */
  source_label?: string | null;
}

export interface PolicySettings {
  /** מהסף ומעלה, איחור נחשב חיסור. null = איחורים אינם חיסורים. */
  late_threshold_minutes: number | null;
  late_over_threshold_mode: LateOverThresholdMode;
}

export const DEFAULT_POLICY: PolicySettings = {
  late_threshold_minutes: null,
  late_over_threshold_mode: "absence_justified",
};

// ───────────────────────── "מגיעים" ─────────────────────────

/**
 * מי נחשב "מגיע": מי שמגיע, מי שמאחר ומי שיוצא מוקדם.
 * ההגדרה הזאת זהה בכל המסכים ובדוח, ומוגדרת כאן בלבד.
 */
export function isComing(entry: Pick<AttendanceEntry, "status">): boolean {
  return entry.status === "present" || entry.status === "late" || entry.status === "early_leave";
}

export function countComing(entries: readonly Pick<AttendanceEntry, "status">[]): number {
  return entries.filter(isComing).length;
}

// ───────────────────── איחור שנספר כחיסור ─────────────────────

/**
 * האם האיחור הזה נספר כחיסור, לפי סף הדקות שבהגדרות.
 * בלי סף — לעולם לא. רשומה מיובאת נקבעת לפי התווית שלה ולא לפי הסף,
 * כי בייצוא לא נשמרו דקות ואי אפשר להמציא אותן.
 */
export function lateCountsAsAbsence(entry: AttendanceEntry, policy: PolicySettings): boolean {
  if (entry.status !== "late") return false;

  if (entry.source_label) {
    return (
      entry.source_label === "איחור (חיסור מוצדק)" ||
      entry.source_label === "איחור (חיסור לא מוצדק)"
    );
  }

  const threshold = policy.late_threshold_minutes;
  if (threshold === null || entry.late_minutes === null || entry.late_minutes === undefined) {
    return false;
  }
  if (entry.late_minutes < threshold) return false;

  // מעל הסף: איחור לא מוצדק תמיד חיסור; מוצדק — לפי הבחירה בהגדרות.
  if (entry.justified === false) return true;
  return policy.late_over_threshold_mode === "absence_justified";
}

/**
 * האם הסימון הזה נספר כחיסור לצורך סעיפי התקנון.
 * "חיסור" = לא מגיע/ה, או אי מענה שלא הגיע בפועל, או איחור שעבר את הסף.
 * "אי מענה (הגיע)" אינו חיסור.
 */
export function isAbsence(entry: AttendanceEntry, policy: PolicySettings): boolean {
  if (entry.status === "absent") return true;
  if (entry.status === "no_answer") return entry.arrived === false;
  return lateCountsAsAbsence(entry, policy);
}

/** האם החיסור מוצדק. רק למי שהוא חיסור. */
export function isJustifiedAbsence(entry: AttendanceEntry, policy: PolicySettings): boolean {
  if (!isAbsence(entry, policy)) return false;
  if (entry.status === "no_answer") return false; // אי מענה שלא הגיע אינו מוצדק
  return entry.justified === true;
}

// ───────────────────── תוויות הייצוא ─────────────────────

/** התווית שתיכתב בתא באקסל. מחרוזת ריקה = תא ריק. */
export function labelOf(entry: AttendanceEntry, policy: PolicySettings): ExcelLabel | "" {
  switch (entry.status) {
    case "present":
      return "נוכחות";

    case "late": {
      const asAbsence = lateCountsAsAbsence(entry, policy);
      if (asAbsence) {
        return entry.justified ? "איחור (חיסור מוצדק)" : "איחור (חיסור לא מוצדק)";
      }
      return entry.justified ? "איחור מוצדק" : "איחור לא מוצדק";
    }

    case "early_leave":
      return entry.justified ? "יציאה מוצדקת" : "יציאה לא מוצדקת";

    case "absent":
      return entry.justified ? "חיסור מוצדק" : "חיסור לא מוצדק";

    case "no_answer":
      return entry.arrived ? "אי מענה (הגיע)" : "אי מענה (לא הגיע)";

    case "unset":
    default:
      return "";
  }
}

/**
 * ההפך: תווית מהאקסל אל סימון. משמש את הייבוא.
 * דקות איחור ושעת יציאה לא קיימות בייצוא, ולכן הן נשארות ריקות,
 * והתווית המקורית נשמרת כדי שהייצוא הבא יחזיר בדיוק את אותו ערך.
 */
export function entryFromLabel(label: string): AttendanceEntry | null {
  const clean = label.trim().replace(/\s+/g, " ");

  switch (clean) {
    case "נוכחות":
      return { status: "present", source_label: clean };
    case "איחור מוצדק":
      return { status: "late", justified: true, source_label: clean };
    case "איחור לא מוצדק":
      return { status: "late", justified: false, source_label: clean };
    case "איחור (חיסור מוצדק)":
      return { status: "late", justified: true, source_label: clean };
    case "איחור (חיסור לא מוצדק)":
      return { status: "late", justified: false, source_label: clean };
    case "חיסור מוצדק":
      return { status: "absent", justified: true, source_label: clean };
    case "חיסור לא מוצדק":
      return { status: "absent", justified: false, source_label: clean };
    case "יציאה מוצדקת":
      return { status: "early_leave", justified: true, source_label: clean };
    case "יציאה לא מוצדקת":
      return { status: "early_leave", justified: false, source_label: clean };
    case "אי מענה (הגיע)":
      return { status: "no_answer", arrived: true, source_label: clean };
    case "אי מענה (לא הגיע)":
      return { status: "no_answer", arrived: false, source_label: clean };
    case "":
      return { status: "unset" };
    default:
      return null;
  }
}

export function isExcelLabel(value: string): value is ExcelLabel {
  return (EXCEL_LABELS as readonly string[]).includes(value.trim().replace(/\s+/g, " "));
}

// ───────────────────── פרטי חובה ─────────────────────

export type MissingField = "late_minutes" | "leave_time" | "justified" | "arrived";

export const MISSING_FIELD_LABEL: Record<MissingField, string> = {
  late_minutes: "דקות איחור",
  leave_time: "שעה",
  justified: "מוצדק/ת או לא",
  arrived: "הגיע/ה בפועל או לא",
};

/**
 * מה חסר כדי שאפשר יהיה לשמור את הסימון הזה.
 * רשומה שהגיעה מייבוא פטורה מדקות ומשעה, כי הן לא היו בקובץ.
 */
export function missingFields(entry: AttendanceEntry): MissingField[] {
  const missing: MissingField[] = [];
  const imported = Boolean(entry.source_label);

  switch (entry.status) {
    case "late":
      if (!imported && entry.late_minutes == null) missing.push("late_minutes");
      if (entry.justified === null || entry.justified === undefined) missing.push("justified");
      break;

    case "early_leave":
      if (!imported && !entry.leave_time) missing.push("leave_time");
      if (entry.justified === null || entry.justified === undefined) missing.push("justified");
      break;

    case "absent":
      if (entry.justified === null || entry.justified === undefined) missing.push("justified");
      break;

    case "no_answer":
      if (entry.arrived === null || entry.arrived === undefined) missing.push("arrived");
      break;

    default:
      break;
  }

  return missing;
}

export function isComplete(entry: AttendanceEntry): boolean {
  return missingFields(entry).length === 0;
}

/** מנקה שדות שאינם רלוונטיים לסטטוס החדש, כדי שלא יישארו שאריות. */
export function withStatus(entry: AttendanceEntry, status: AttendanceStatus): AttendanceEntry {
  const base: AttendanceEntry = {
    ...entry,
    status,
    // שינוי ידני מבטל את התווית המיובאת: מעכשיו זו רשומה שנערכה כאן.
    source_label: null,
  };

  switch (status) {
    case "late":
      return { ...base, leave_time: null, arrived: null };
    case "early_leave":
      return { ...base, late_minutes: null, arrived: null };
    case "absent":
      return { ...base, late_minutes: null, leave_time: null, arrived: null };
    case "no_answer":
      return { ...base, late_minutes: null, leave_time: null, justified: null, reason: null };
    case "uncertain":
    case "present":
    case "unset":
    default:
      return {
        ...base,
        late_minutes: null,
        leave_time: null,
        justified: null,
        arrived: null,
        reason: null,
      };
  }
}
