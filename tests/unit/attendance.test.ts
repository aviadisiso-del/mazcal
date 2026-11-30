import { describe, expect, it } from "vitest";

import {
  DEFAULT_POLICY,
  EXCEL_LABELS,
  LABEL_COLORS,
  countComing,
  entryFromLabel,
  isAbsence,
  isComing,
  isComplete,
  isExcelLabel,
  isJustifiedAbsence,
  labelOf,
  lateCountsAsAbsence,
  missingFields,
  withStatus,
  type AttendanceEntry,
  type PolicySettings,
} from "@/domain/attendance";

const noThreshold: PolicySettings = DEFAULT_POLICY;
const threshold15: PolicySettings = {
  late_threshold_minutes: 15,
  late_over_threshold_mode: "absence_justified",
};
const threshold15KeepLate: PolicySettings = {
  late_threshold_minutes: 15,
  late_over_threshold_mode: "late_justified",
};

describe('מי נחשב "מגיע"', () => {
  it("מגיע, מאחר ויוצא מוקדם — כולם מגיעים", () => {
    expect(isComing({ status: "present" })).toBe(true);
    expect(isComing({ status: "late" })).toBe(true);
    expect(isComing({ status: "early_leave" })).toBe(true);
  });

  it("לא מגיע, אי מענה ולא נקבע — אינם מגיעים", () => {
    expect(isComing({ status: "absent" })).toBe(false);
    expect(isComing({ status: "no_answer" })).toBe(false);
    expect(isComing({ status: "unset" })).toBe(false);
  });

  it("המונה סופר את שלושת הסטטוסים יחד", () => {
    const entries = [
      { status: "present" as const },
      { status: "late" as const },
      { status: "early_leave" as const },
      { status: "absent" as const },
      { status: "unset" as const },
    ];
    expect(countComing(entries)).toBe(3);
  });
});

describe("איחור שנספר כחיסור", () => {
  it("בלי סף, איחור לעולם אינו חיסור", () => {
    const entry: AttendanceEntry = { status: "late", justified: false, late_minutes: 90 };
    expect(lateCountsAsAbsence(entry, noThreshold)).toBe(false);
    expect(isAbsence(entry, noThreshold)).toBe(false);
  });

  it("מתחת לסף אינו חיסור, ומהסף ומעלה כן", () => {
    const under: AttendanceEntry = { status: "late", justified: false, late_minutes: 14 };
    const exact: AttendanceEntry = { status: "late", justified: false, late_minutes: 15 };
    expect(lateCountsAsAbsence(under, threshold15)).toBe(false);
    expect(lateCountsAsAbsence(exact, threshold15)).toBe(true);
  });

  it("איחור מוצדק מעל הסף — לפי הבחירה בהגדרות", () => {
    const entry: AttendanceEntry = { status: "late", justified: true, late_minutes: 30 };
    expect(lateCountsAsAbsence(entry, threshold15)).toBe(true);
    expect(lateCountsAsAbsence(entry, threshold15KeepLate)).toBe(false);
  });

  it("איחור לא מוצדק מעל הסף הוא חיסור בכל מצב", () => {
    const entry: AttendanceEntry = { status: "late", justified: false, late_minutes: 30 };
    expect(lateCountsAsAbsence(entry, threshold15)).toBe(true);
    expect(lateCountsAsAbsence(entry, threshold15KeepLate)).toBe(true);
  });

  it("רשומה מיובאת נקבעת לפי התווית ולא לפי הסף", () => {
    const imported = entryFromLabel("איחור (חיסור לא מוצדק)");
    expect(imported).not.toBeNull();
    expect(lateCountsAsAbsence(imported!, noThreshold)).toBe(true);

    const plainLate = entryFromLabel("איחור לא מוצדק");
    expect(lateCountsAsAbsence(plainLate!, threshold15)).toBe(false);
  });
});

describe("מה נחשב חיסור", () => {
  it("לא מגיע/ה הוא תמיד חיסור", () => {
    expect(isAbsence({ status: "absent", justified: true }, noThreshold)).toBe(true);
    expect(isAbsence({ status: "absent", justified: false }, noThreshold)).toBe(true);
  });

  it("אי מענה שלא הגיע הוא חיסור, ואי מענה שהגיע אינו", () => {
    expect(isAbsence({ status: "no_answer", arrived: false }, noThreshold)).toBe(true);
    expect(isAbsence({ status: "no_answer", arrived: true }, noThreshold)).toBe(false);
  });

  it("יציאה מוקדמת אינה חיסור", () => {
    expect(isAbsence({ status: "early_leave", justified: false }, noThreshold)).toBe(false);
  });

  it("חיסור מוצדק רק כשסומן מוצדק, ואי מענה לעולם אינו מוצדק", () => {
    expect(isJustifiedAbsence({ status: "absent", justified: true }, noThreshold)).toBe(true);
    expect(isJustifiedAbsence({ status: "absent", justified: false }, noThreshold)).toBe(false);
    expect(isJustifiedAbsence({ status: "no_answer", arrived: false }, noThreshold)).toBe(false);
  });
});

describe("תוויות האקסל", () => {
  it("אחת עשרה תוויות, וכולן מוכרות", () => {
    expect(EXCEL_LABELS).toHaveLength(11);
    for (const label of EXCEL_LABELS) expect(isExcelLabel(label)).toBe(true);
    expect(isExcelLabel("משהו אחר")).toBe(false);
  });

  it("לכל תווית יש צבע מלא וצבע טקסט", () => {
    for (const label of EXCEL_LABELS) {
      expect(LABEL_COLORS[label].fill).toMatch(/^[0-9A-F]{6}$/);
      expect(LABEL_COLORS[label].text).toMatch(/^[0-9A-F]{6}$/);
    }
  });

  it("טקסט לבן בדיוק על שלושת הצבעים הכהים", () => {
    const white = EXCEL_LABELS.filter((label) => LABEL_COLORS[label].text === "FFFFFF");
    expect(white).toEqual([
      "איחור (חיסור לא מוצדק)",
      "חיסור לא מוצדק",
      "יציאה לא מוצדקת",
    ]);
  });

  it("הצבעים תואמים למקרא שבקבצים הקיימים", () => {
    expect(LABEL_COLORS["נוכחות"].fill).toBe("92D050");
    expect(LABEL_COLORS["איחור מוצדק"].fill).toBe("FFFF00");
    expect(LABEL_COLORS["איחור לא מוצדק"].fill).toBe("FFC000");
    expect(LABEL_COLORS["איחור (חיסור מוצדק)"].fill).toBe("E26B0A");
    expect(LABEL_COLORS["איחור (חיסור לא מוצדק)"].fill).toBe("C00000");
    expect(LABEL_COLORS["חיסור מוצדק"].fill).toBe("FF99CC");
    expect(LABEL_COLORS["חיסור לא מוצדק"].fill).toBe("FF0000");
    expect(LABEL_COLORS["יציאה מוצדקת"].fill).toBe("00B0F0");
    expect(LABEL_COLORS["יציאה לא מוצדקת"].fill).toBe("7030A0");
    expect(LABEL_COLORS["אי מענה (הגיע)"].fill).toBe("A9D08E");
    expect(LABEL_COLORS["אי מענה (לא הגיע)"].fill).toBe("BFBFBF");
  });
});

describe("סימון אל תווית", () => {
  it("נוכחות", () => {
    expect(labelOf({ status: "present" }, noThreshold)).toBe("נוכחות");
  });

  it("לא נקבע הוא תא ריק", () => {
    expect(labelOf({ status: "unset" }, noThreshold)).toBe("");
  });

  it("איחור בלי סף נשאר איחור", () => {
    expect(labelOf({ status: "late", justified: true, late_minutes: 60 }, noThreshold)).toBe(
      "איחור מוצדק",
    );
    expect(labelOf({ status: "late", justified: false, late_minutes: 60 }, noThreshold)).toBe(
      "איחור לא מוצדק",
    );
  });

  it("איחור מעל הסף הופך לאיחור (חיסור)", () => {
    expect(labelOf({ status: "late", justified: true, late_minutes: 20 }, threshold15)).toBe(
      "איחור (חיסור מוצדק)",
    );
    expect(labelOf({ status: "late", justified: false, late_minutes: 20 }, threshold15)).toBe(
      "איחור (חיסור לא מוצדק)",
    );
  });

  it("חיסור, יציאה ואי מענה", () => {
    expect(labelOf({ status: "absent", justified: true }, noThreshold)).toBe("חיסור מוצדק");
    expect(labelOf({ status: "absent", justified: false }, noThreshold)).toBe("חיסור לא מוצדק");
    expect(labelOf({ status: "early_leave", justified: true }, noThreshold)).toBe("יציאה מוצדקת");
    expect(labelOf({ status: "early_leave", justified: false }, noThreshold)).toBe(
      "יציאה לא מוצדקת",
    );
    expect(labelOf({ status: "no_answer", arrived: true }, noThreshold)).toBe("אי מענה (הגיע)");
    expect(labelOf({ status: "no_answer", arrived: false }, noThreshold)).toBe("אי מענה (לא הגיע)");
  });
});

describe("תווית אל סימון, והלוך-חזור", () => {
  it("כל תווית חוזרת לעצמה אחרי המרה לשני הכיוונים", () => {
    for (const label of EXCEL_LABELS) {
      const entry = entryFromLabel(label);
      expect(entry, label).not.toBeNull();
      expect(labelOf(entry!, noThreshold), label).toBe(label);
    }
  });

  it("הלוך-חזור נשמר גם כשיש סף איחור בהגדרות", () => {
    for (const label of EXCEL_LABELS) {
      const entry = entryFromLabel(label);
      expect(labelOf(entry!, threshold15), label).toBe(label);
    }
  });

  it("תא ריק הוא לא נקבע", () => {
    expect(entryFromLabel("")).toEqual({ status: "unset" });
    expect(entryFromLabel("   ")).toEqual({ status: "unset" });
  });

  it("רווחים כפולים בתווית לא מבלבלים", () => {
    expect(entryFromLabel("איחור  (חיסור   מוצדק)")?.status).toBe("late");
  });

  it("תווית לא מוכרת מחזירה null ולא ניחוש", () => {
    expect(entryFromLabel("נוכח")).toBeNull();
    expect(entryFromLabel("חיסור")).toBeNull();
  });
});

describe("פרטי חובה", () => {
  it("נוכחות ולא נקבע לא דורשים כלום", () => {
    expect(missingFields({ status: "present" })).toEqual([]);
    expect(missingFields({ status: "unset" })).toEqual([]);
  });

  it("איחור דורש דקות והצדקה", () => {
    expect(missingFields({ status: "late" })).toEqual(["late_minutes", "justified"]);
    expect(missingFields({ status: "late", late_minutes: 10 })).toEqual(["justified"]);
    expect(missingFields({ status: "late", late_minutes: 10, justified: false })).toEqual([]);
  });

  it("יציאה מוקדמת דורשת שעה והצדקה", () => {
    expect(missingFields({ status: "early_leave" })).toEqual(["leave_time", "justified"]);
    expect(missingFields({ status: "early_leave", leave_time: "20:30", justified: true })).toEqual(
      [],
    );
  });

  it("חיסור דורש הצדקה בלבד; סיבה אינה חובה", () => {
    expect(missingFields({ status: "absent" })).toEqual(["justified"]);
    expect(missingFields({ status: "absent", justified: true })).toEqual([]);
  });

  it("אי מענה דורש הכרעה אם הגיע בפועל", () => {
    expect(missingFields({ status: "no_answer" })).toEqual(["arrived"]);
    expect(missingFields({ status: "no_answer", arrived: false })).toEqual([]);
  });

  it("רשומה מיובאת פטורה מדקות ומשעה, אבל לא מהצדקה", () => {
    const late = entryFromLabel("איחור מוצדק")!;
    expect(missingFields(late)).toEqual([]);
    expect(isComplete(late)).toBe(true);

    const leave = entryFromLabel("יציאה לא מוצדקת")!;
    expect(missingFields(leave)).toEqual([]);
  });
});

describe("החלפת סטטוס מנקה שאריות", () => {
  const full: AttendanceEntry = {
    status: "late",
    justified: true,
    late_minutes: 20,
    leave_time: "20:00",
    arrived: true,
    reason: "סיבה",
  };

  it("מעבר לנוכחות מנקה הכול", () => {
    expect(withStatus(full, "present")).toEqual({
      status: "present",
      justified: null,
      late_minutes: null,
      leave_time: null,
      arrived: null,
      reason: null,
      source_label: null,
    });
  });

  it("מעבר לאיחור משאיר דקות והצדקה ומנקה שעה", () => {
    const next = withStatus(full, "late");
    expect(next.late_minutes).toBe(20);
    expect(next.justified).toBe(true);
    expect(next.leave_time).toBeNull();
  });

  it("מעבר לאי מענה מנקה הצדקה, דקות, שעה וסיבה", () => {
    const next = withStatus(full, "no_answer");
    expect(next.justified).toBeNull();
    expect(next.late_minutes).toBeNull();
    expect(next.leave_time).toBeNull();
    expect(next.reason).toBeNull();
  });

  it("עריכה ידנית מבטלת את התווית המיובאת", () => {
    const imported = entryFromLabel("חיסור מוצדק")!;
    expect(imported.source_label).toBe("חיסור מוצדק");
    expect(withStatus(imported, "present").source_label).toBeNull();
  });
});
