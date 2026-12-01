import { describe, it, expect } from "vitest";

import {
  labelOf,
  entryFromLabel,
  EXCEL_LABELS,
  LABEL_COLORS,
  DEFAULT_POLICY,
  type AttendanceEntry,
  type ExcelLabel,
} from "@/domain/attendance";
import type { ExportData } from "@/domain/excel-export";

describe("Excel export round-trip", () => {
  it("every label survives entryFromLabel → labelOf", () => {
    for (const label of EXCEL_LABELS) {
      const entry = entryFromLabel(label);
      expect(entry, `entryFromLabel("${label}") returned null`).not.toBeNull();
      const back = labelOf(entry!, DEFAULT_POLICY);
      expect(back).toBe(label);
    }
  });

  it("empty cell round-trips to empty string", () => {
    const entry = entryFromLabel("");
    expect(entry).toEqual({ status: "unset" });
    expect(labelOf(entry!, DEFAULT_POLICY)).toBe("");
  });

  it("every label has a color entry", () => {
    for (const label of EXCEL_LABELS) {
      expect(LABEL_COLORS[label]).toBeDefined();
      expect(LABEL_COLORS[label].fill).toMatch(/^[0-9A-Fa-f]{6}$/);
      expect(LABEL_COLORS[label].text).toMatch(/^[0-9A-Fa-f]{6}$/);
    }
  });

  it("white text on dark backgrounds", () => {
    const whiteText: ExcelLabel[] = [
      "איחור (חיסור לא מוצדק)",
      "חיסור לא מוצדק",
      "יציאה לא מוצדקת",
    ];
    for (const label of whiteText) {
      expect(LABEL_COLORS[label].text).toBe("FFFFFF");
    }
  });

  it("late with threshold as absence round-trips", () => {
    const policy = { ...DEFAULT_POLICY, late_threshold_minutes: 10, late_over_threshold_mode: "absence_justified" as const };
    const entry: AttendanceEntry = {
      status: "late",
      justified: true,
      late_minutes: 15,
    };
    const label = labelOf(entry, policy);
    expect(label).toBe("איחור (חיסור מוצדק)");

    const imported = entryFromLabel(label);
    expect(imported).not.toBeNull();
    const backLabel = labelOf(imported!, DEFAULT_POLICY);
    expect(backLabel).toBe("איחור (חיסור מוצדק)");
  });

  it("imported label is preserved via source_label", () => {
    const entry = entryFromLabel("איחור (חיסור לא מוצדק)")!;
    expect(entry.source_label).toBe("איחור (חיסור לא מוצדק)");
    const label = labelOf(entry, DEFAULT_POLICY);
    expect(label).toBe("איחור (חיסור לא מוצדק)");
  });
});

describe("ExportData types", () => {
  it("ExportData accepts people with roles", () => {
    // Compile-time check: ExportData.people must include sort_order and roles
    const data: ExportData = {
      groupName: "test",
      meetings: [],
      people: [
        {
          id: "1", owner_id: "o", name: "אבי",
          sort_order: 0, roles: [],
          phone: null, created_at: "2026-01-01T00:00:00Z",
          updated_at: "2026-01-01T00:00:00Z", client_updated_at: "2026-01-01T00:00:00Z",
          deleted_at: null,
        },
      ],
      policy: DEFAULT_POLICY,
    };
    expect(data.people[0]!.name).toBe("אבי");
  });
});
