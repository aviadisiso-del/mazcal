import {
  STATUS_LABEL,
  countComing,
  type AttendanceEntry,
  type AttendanceStatus,
  type PolicySettings,
} from "./attendance";

export interface ReportPerson {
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
  "absent",
  "no_answer",
  "unset",
];

/** מציג תאריך ISO בצורה שקוראים בה בעברית: 5.11.2026 */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${Number(day)}.${Number(month)}.${year}`;
}

function justificationText(justified: boolean | null | undefined): string {
  if (justified === true) return "מוצדק";
  if (justified === false) return "לא מוצדק";
  return "";
}

/** הפרטים שנוספים לשם בתוך השורה: דקות, שעה, הצדקה וסיבה. */
function detailsOf(entry: AttendanceEntry): string {
  const parts: string[] = [];

  if (entry.status === "late" && entry.late_minutes != null) {
    parts.push(`${entry.late_minutes} דק׳`);
  }
  if (entry.status === "early_leave" && entry.leave_time) {
    parts.push(entry.leave_time.slice(0, 5));
  }
  if (entry.status === "no_answer") {
    parts.push(entry.arrived === true ? "הגיע בפועל" : entry.arrived === false ? "לא הגיע" : "");
  }

  const justification = justificationText(entry.justified);
  if (justification && entry.status !== "no_answer") parts.push(justification);

  if (entry.reason?.trim()) parts.push(entry.reason.trim());

  const filtered = parts.filter(Boolean);
  return filtered.length > 0 ? ` — ${filtered.join(", ")}` : "";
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

  const heading = [options.title.trim(), formatDate(options.date)].filter(Boolean).join(" — ");
  if (heading) lines.push(heading);

  if (options.notes?.trim()) {
    lines.push("", options.notes.trim());
  }

  for (const status of SECTION_ORDER) {
    const inSection = people.filter((person) => person.entry.status === status);
    if (inSection.length === 0) continue;

    lines.push("", `${STATUS_LABEL[status]} (${inSection.length}):`);
    for (const person of inSection) {
      lines.push(`• ${person.name}${detailsOf(person.entry)}`);
    }
  }

  if (options.showTotals) {
    const coming = countComing(people.map((person) => person.entry));
    lines.push("", `מגיעים: ${coming} מתוך ${people.length}`);
  }

  return lines.join("\n").trim();
}

/** קישור לשיתוף הדוח בוואטסאפ. */
export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
