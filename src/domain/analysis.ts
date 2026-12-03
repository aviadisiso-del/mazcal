import type { AttendanceEntry, PolicySettings } from "./attendance";
import { isComing, isAbsence, isJustifiedAbsence } from "./attendance";
import type { PolicyRuleType, PolicyWindowKind } from "@/lib/supabase/database.types";

export interface AttendanceRecord {
  meetingId: string;
  meetingDate: string;
  meetingName?: string;
  entry: AttendanceEntry;
}

export interface PersonStats {
  personId: string;
  total: number;
  present: number;
  late: number;
  earlyLeave: number;
  absent: number;
  noAnswer: number;
  unset: number;
  absenceCount: number;
  justifiedAbsenceCount: number;
  unjustifiedAbsenceCount: number;
  comingPercent: number;
  absencePercent: number;
  longestUnjustifiedAbsenceStreak: number;
  currentUnjustifiedAbsenceStreak: number;
}

export function computePersonStats(
  records: AttendanceRecord[],
  policy: PolicySettings,
): PersonStats {
  const sorted = [...records].sort((a, b) => a.meetingDate.localeCompare(b.meetingDate));

  let present = 0;
  let late = 0;
  let earlyLeave = 0;
  let absent = 0;
  let noAnswer = 0;
  let unset = 0;
  let absenceCount = 0;
  let justifiedAbsenceCount = 0;
  let unjustifiedAbsenceCount = 0;
  let longestUnjustifiedAbsenceStreak = 0;
  let currentUnjustifiedAbsenceStreak = 0;

  for (const rec of sorted) {
    switch (rec.entry.status) {
      case "present": present++; break;
      case "late": late++; break;
      case "early_leave": earlyLeave++; break;
      case "absent": absent++; break;
      case "no_answer": noAnswer++; break;
      case "unset": unset++; break;
    }

    if (isAbsence(rec.entry, policy)) {
      absenceCount++;
      if (isJustifiedAbsence(rec.entry, policy)) {
        justifiedAbsenceCount++;
        currentUnjustifiedAbsenceStreak = 0;
      } else {
        unjustifiedAbsenceCount++;
        currentUnjustifiedAbsenceStreak++;
        if (currentUnjustifiedAbsenceStreak > longestUnjustifiedAbsenceStreak) {
          longestUnjustifiedAbsenceStreak = currentUnjustifiedAbsenceStreak;
        }
      }
    } else if (rec.entry.status !== "unset") {
      currentUnjustifiedAbsenceStreak = 0;
    }
  }

  const total = sorted.length;
  const comingCount = sorted.filter((r) => isComing(r.entry)).length;

  return {
    personId: "",
    total,
    present,
    late,
    earlyLeave,
    absent,
    noAnswer,
    unset,
    absenceCount,
    justifiedAbsenceCount,
    unjustifiedAbsenceCount,
    comingPercent: total > 0 ? Math.round((comingCount / total) * 100) : 0,
    absencePercent: total > 0 ? Math.round((absenceCount / total) * 100) : 0,
    longestUnjustifiedAbsenceStreak,
    currentUnjustifiedAbsenceStreak,
  };
}

export interface PolicyRule {
  id: string;
  name: string;
  description: string | null;
  type: PolicyRuleType;
  threshold: number;
  windowKind: PolicyWindowKind;
  windowValue: number;
  active: boolean;
}

export interface PolicyAlert {
  personId: string;
  ruleId: string;
  ruleName: string;
  ruleType: PolicyRuleType;
  currentValue: number;
  threshold: number;
  handled: boolean;
  handledId: string | null;
}

export function evaluateRule(
  rule: PolicyRule,
  records: AttendanceRecord[],
  policy: PolicySettings,
): { triggered: boolean; value: number } {
  const windowed = applyWindow(records, rule.windowKind, rule.windowValue);

  let value = 0;
  switch (rule.type) {
    case "unjustified_absence_streak":
      value = computeCurrentStreak(windowed, policy, false);
      break;
    case "unjustified_absence_total":
      value = countAbsences(windowed, policy, false);
      break;
    case "justified_absence_total":
      value = countAbsences(windowed, policy, true);
      break;
    case "justified_absence_ethics":
      value = countAbsences(windowed, policy, true);
      break;
    case "unjustified_late_total":
      value = countLateUnjustified(windowed);
      break;
    case "justified_late_total":
      value = countLateJustified(windowed);
      break;
    case "unjustified_leave_total":
      value = countLeaveUnjustified(windowed);
      break;
    case "justified_leave_total":
      value = countLeaveJustified(windowed);
      break;
  }

  return { triggered: value >= rule.threshold, value };
}

function applyWindow(
  records: AttendanceRecord[],
  kind: PolicyWindowKind,
  value: number,
): AttendanceRecord[] {
  const sorted = [...records].sort((a, b) => a.meetingDate.localeCompare(b.meetingDate));

  if (kind === "meetings") {
    return sorted.slice(-value);
  }

  // months: last N months from today
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - value);
  const cutoffStr = cutoff.toISOString().slice(0, 10);
  return sorted.filter((r) => r.meetingDate >= cutoffStr);
}

function computeCurrentStreak(
  records: AttendanceRecord[],
  policy: PolicySettings,
  justified: boolean,
): number {
  const sorted = [...records].sort((a, b) => a.meetingDate.localeCompare(b.meetingDate));
  let streak = 0;
  for (let i = sorted.length - 1; i >= 0; i--) {
    const entry = sorted[i]!.entry;
    if (!isAbsence(entry, policy)) break;
    if (justified && !isJustifiedAbsence(entry, policy)) break;
    if (!justified && isJustifiedAbsence(entry, policy)) break;
    streak++;
  }
  return streak;
}

function countAbsences(
  records: AttendanceRecord[],
  policy: PolicySettings,
  justified: boolean,
): number {
  return records.filter((r) => {
    if (!isAbsence(r.entry, policy)) return false;
    return justified ? isJustifiedAbsence(r.entry, policy) : !isJustifiedAbsence(r.entry, policy);
  }).length;
}

function countLateUnjustified(records: AttendanceRecord[]): number {
  return records.filter(
    (r) => r.entry.status === "late" && r.entry.justified === false,
  ).length;
}

function countLateJustified(records: AttendanceRecord[]): number {
  return records.filter(
    (r) => r.entry.status === "late" && r.entry.justified === true,
  ).length;
}

function countLeaveUnjustified(records: AttendanceRecord[]): number {
  return records.filter(
    (r) => r.entry.status === "early_leave" && r.entry.justified === false,
  ).length;
}

function countLeaveJustified(records: AttendanceRecord[]): number {
  return records.filter(
    (r) => r.entry.status === "early_leave" && r.entry.justified === true,
  ).length;
}

export const RULE_TYPE_LABEL: Record<PolicyRuleType, string> = {
  unjustified_absence_streak: "רצף חיסורים לא מוצדקים",
  unjustified_absence_total: "סה\"כ חיסורים לא מוצדקים",
  justified_absence_total: "סה\"כ חיסורים מוצדקים",
  justified_absence_ethics: "חיסורים מוצדקים (ועדת אתיקה)",
  unjustified_late_total: "סה\"כ איחורים לא מוצדקים",
  justified_late_total: "סה\"כ איחורים מוצדקים",
  unjustified_leave_total: "סה\"כ יציאות לא מוצדקות",
  justified_leave_total: "סה\"כ יציאות מוצדקות",
};

export const WINDOW_KIND_LABEL: Record<PolicyWindowKind, string> = {
  meetings: "ישיבות אחרונות",
  months: "חודשים אחרונים",
};
