import {
  countComing,
  type AttendanceEntry,
  type AttendanceStatus,
  type PolicySettings,
} from "./attendance";

export interface ReportPerson {
  id: string;
  name: string;
  entry: AttendanceEntry;
}

export interface ReportOptions {
  /** שם הישיבה */
  title: string;
  /** תאריך בפורמט ISO (yyyy-mm-dd) */
  date: string;
  /** הערה כללית לישיבה */
  notes?: string | null;
  /** שורת "מגיעים: X מתוך Y" */
  showTotals: boolean;
}

/** סדר המקטעים בדוח. "לא נקבע" בסוף, ורק אם יש בו מישהו. */
const SECTION_ORDER: readonly AttendanceStatus[] = [
  "present",
  "late",
  "early_leave",
  "uncertain",
  "absent",
  "no_answer",
  "unset",
];

/** כותרות מקטעים בדוח הטקסט */
const REPORT_LABEL: Record<AttendanceStatus, string> = {
  present: "מגיעים",
  late: "מאחרים",
  early_leave: "יוצאים מוקדם",
  uncertain: "לא בטוחים",
  absent: "לא מגיעים",
  no_answer: "אי מענה",
  unset: "לא נקבע",
};

/** מציג תאריך ISO בצורה שקוראים בה בעברית: 5.11.2026 */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${Number(day)}.${Number(month)}.${year}`;
}

/** הפרט שמוצג בסוגריים ליד השם (שעה בלבד). */
function inlineDetail(entry: AttendanceEntry): string {
  if ((entry.status === "late" || entry.status === "early_leave") && entry.leave_time) {
    return entry.leave_time.slice(0, 5);
  }
  if (entry.status === "late" && entry.late_minutes != null) {
    return `${entry.late_minutes} דק׳`;
  }
  if (entry.status === "no_answer") {
    if (entry.arrived === true) return "הגיע/ה בפועל";
    if (entry.arrived === false) return "לא הגיע/ה";
  }
  return "";
}

/**
 * הדוח להעתקה או לשליחה בוואטסאפ.
 * טקסט בלבד, בלי עיצוב שלא שורד העתקה.
 */
export function buildReport(
  people: readonly ReportPerson[],
  _policy: PolicySettings,
  options: ReportOptions,
): string {
  const lines: string[] = [];

  if (options.showTotals) {
    const coming = countComing(people.map((person) => person.entry));
    lines.push(`מגיעים: ${coming} מתוך ${people.length}`);
  }

  for (const status of SECTION_ORDER) {
    const inSection = people.filter((person) => person.entry.status === status);
    if (inSection.length === 0) continue;

    lines.push("", `${REPORT_LABEL[status]}:`);
    for (const person of inSection) {
      const detail = inlineDetail(person.entry);
      lines.push(detail ? `${person.name} (${detail})` : person.name);
    }
  }

  return lines.join("\n").trim();
}

/** קישור לשיתוף הדוח בוואטסאפ. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
