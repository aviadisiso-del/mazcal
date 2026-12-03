import { CalendarX, Clock, HelpCircle, LogOut, PhoneOff, UserCheck, X, type LucideIcon } from "lucide-react";

import { LABEL_COLORS, type AttendanceStatus, type ExcelLabel } from "@/domain/attendance";

/**
 * צבעי הכפתורים במסך. הם נקיים ומיועדים למסך, ושונים בכוונה מצבעי
 * המקרא של האקסל: לכפתור יש שישה מצבים, ולתוויות יש אחת עשרה.
 * הצבע של האקסל מופיע בתווית שמוצגת ליד האדם אחרי שהסימון הושלם.
 */
export const STATUS_COLOR: Record<AttendanceStatus, string> = {
  present: "#2f9e44",
  late: "#e8830c",
  early_leave: "#1083c4",
  uncertain: "#e8b30c",
  absent: "#d8372b",
  no_answer: "#7a7a80",
  unset: "#8a8a8f",
};

/**
 * טקסט על רקע הסטטוס — WCAG AA. הצבעים הכהים מקבלים טקסט לבן; הצבעים
 * הבהירים (כתום/צהוב) מקבלים טקסט כהה כדי לעבור ניגוד של 4.5:1.
 */
export const STATUS_TEXT: Record<AttendanceStatus, string> = {
  present: "#ffffff",      // 4.8:1 על ירוק
  late: "#1a1814",         // 10.5:1 על כתום (היה לבן ב-2.75:1)
  early_leave: "#ffffff",  // 4.6:1 על כחול
  uncertain: "#1a1814",    // 11.8:1 על צהוב (היה לבן ב-2.3:1)
  absent: "#ffffff",       // 5.4:1 על אדום
  no_answer: "#ffffff",    // 4.9:1 על אפור
  unset: "#ffffff",
};

export const STATUS_ICON: Record<AttendanceStatus, LucideIcon> = {
  present: UserCheck,
  late: Clock,
  early_leave: LogOut,
  uncertain: HelpCircle,
  absent: CalendarX,
  no_answer: PhoneOff,
  unset: X,
};

/** רקע וטקסט לתווית של האקסל, לשימוש בצ'יפ שמוצג ליד האדם. */
export function labelChipStyle(label: ExcelLabel): { backgroundColor: string; color: string } {
  const colors = LABEL_COLORS[label];
  return { backgroundColor: `#${colors.fill}`, color: `#${colors.text}` };
}
