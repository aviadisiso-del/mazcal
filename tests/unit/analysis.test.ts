import { describe, it, expect } from "vitest";
import {
  computePersonStats,
  evaluateRule,
  type AttendanceRecord,
  type PolicyRule,
} from "@/domain/analysis";
import type { PolicySettings } from "@/domain/attendance";

const DEFAULT_POLICY: PolicySettings = {
  late_threshold_minutes: null,
  late_over_threshold_mode: "absence_justified",
};

function rec(date: string, status: string, justified?: boolean): AttendanceRecord {
  return {
    meetingId: `m-${date}`,
    meetingDate: date,
    entry: {
      status: status as any,
      justified: justified ?? null,
    },
  };
}

describe("computePersonStats", () => {
  it("counts basic statuses", () => {
    const records = [
      rec("2026-01-01", "present"),
      rec("2026-01-02", "late", true),
      rec("2026-01-03", "absent", false),
      rec("2026-01-04", "present"),
    ];
    const stats = computePersonStats(records, DEFAULT_POLICY);
    expect(stats.total).toBe(4);
    expect(stats.present).toBe(2);
    expect(stats.late).toBe(1);
    expect(stats.absent).toBe(1);
    expect(stats.comingPercent).toBe(75); // 3 out of 4 are "coming" (present, late, early_leave)
  });

  it("counts unjustified absence streak", () => {
    const records = [
      rec("2026-01-01", "present"),
      rec("2026-01-02", "absent", false),
      rec("2026-01-03", "absent", false),
      rec("2026-01-04", "absent", false),
    ];
    const stats = computePersonStats(records, DEFAULT_POLICY);
    expect(stats.currentUnjustifiedAbsenceStreak).toBe(3);
    expect(stats.longestUnjustifiedAbsenceStreak).toBe(3);
  });

  it("resets streak on presence", () => {
    const records = [
      rec("2026-01-01", "absent", false),
      rec("2026-01-02", "absent", false),
      rec("2026-01-03", "present"),
      rec("2026-01-04", "absent", false),
    ];
    const stats = computePersonStats(records, DEFAULT_POLICY);
    expect(stats.currentUnjustifiedAbsenceStreak).toBe(1);
    expect(stats.longestUnjustifiedAbsenceStreak).toBe(2);
  });

  it("justified absence resets unjustified streak", () => {
    const records = [
      rec("2026-01-01", "absent", false),
      rec("2026-01-02", "absent", true),
      rec("2026-01-03", "absent", false),
    ];
    const stats = computePersonStats(records, DEFAULT_POLICY);
    expect(stats.currentUnjustifiedAbsenceStreak).toBe(1);
    expect(stats.unjustifiedAbsenceCount).toBe(2);
    expect(stats.justifiedAbsenceCount).toBe(1);
  });

  it("empty records gives zero stats", () => {
    const stats = computePersonStats([], DEFAULT_POLICY);
    expect(stats.total).toBe(0);
    expect(stats.comingPercent).toBe(0);
    expect(stats.absencePercent).toBe(0);
  });
});

describe("evaluateRule", () => {
  const streakRule: PolicyRule = {
    id: "r1",
    name: "3 חיסורים ברצף",
    description: null,
    type: "unjustified_absence_streak",
    threshold: 3,
    windowKind: "meetings",
    windowValue: 10,
    active: true,
  };

  it("triggers when streak reaches threshold", () => {
    const records = [
      rec("2026-01-01", "present"),
      rec("2026-01-02", "absent", false),
      rec("2026-01-03", "absent", false),
      rec("2026-01-04", "absent", false),
    ];
    const { triggered, value } = evaluateRule(streakRule, records, DEFAULT_POLICY);
    expect(triggered).toBe(true);
    expect(value).toBe(3);
  });

  it("does not trigger below threshold", () => {
    const records = [
      rec("2026-01-01", "absent", false),
      rec("2026-01-02", "absent", false),
      rec("2026-01-03", "present"),
    ];
    const { triggered, value } = evaluateRule(streakRule, records, DEFAULT_POLICY);
    expect(triggered).toBe(false);
    expect(value).toBe(0);
  });

  const totalRule: PolicyRule = {
    id: "r2",
    name: "5 חיסורים",
    description: null,
    type: "unjustified_absence_total",
    threshold: 2,
    windowKind: "meetings",
    windowValue: 100,
    active: true,
  };

  it("counts total unjustified absences", () => {
    const records = [
      rec("2026-01-01", "absent", false),
      rec("2026-01-02", "present"),
      rec("2026-01-03", "absent", false),
    ];
    const { triggered, value } = evaluateRule(totalRule, records, DEFAULT_POLICY);
    expect(triggered).toBe(true);
    expect(value).toBe(2);
  });

  it("window limits records considered", () => {
    const windowRule: PolicyRule = {
      ...totalRule,
      windowKind: "meetings",
      windowValue: 2,
    };
    const records = [
      rec("2026-01-01", "absent", false),
      rec("2026-01-02", "absent", false),
      rec("2026-01-03", "present"),
      rec("2026-01-04", "present"),
    ];
    const { triggered, value } = evaluateRule(windowRule, records, DEFAULT_POLICY);
    expect(triggered).toBe(false);
    expect(value).toBe(0);
  });
});
