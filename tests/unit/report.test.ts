import { describe, expect, it } from "vitest";

import { DEFAULT_POLICY } from "@/domain/attendance";
import { buildReport, formatDate, whatsappLink, type ReportPerson } from "@/domain/report";

const people: ReportPerson[] = [
  { id: "1", name: "דנה", entry: { status: "present" } },
  { id: "2", name: "יוסי", entry: { status: "late", late_minutes: 15, justified: true } },
  { id: "3", name: "רות", entry: { status: "early_leave", leave_time: "20:30:00", justified: false } },
  { id: "4", name: "אבי", entry: { status: "absent", justified: false, reason: "עבודה" } },
  { id: "5", name: "נועה", entry: { status: "no_answer", arrived: false } },
  { id: "6", name: "תמר", entry: { status: "unset" } },
];

const options = { title: "מליאה", date: "2026-11-05", showTotals: true };

describe("formatDate", () => {
  it("הופך תאריך ISO לצורה שקוראים בעברית", () => {
    expect(formatDate("2026-11-05")).toBe("5.11.2026");
    expect(formatDate("2026-02-26")).toBe("26.2.2026");
  });

  it("מחזיר כמות שהוא מה שאינו תאריך", () => {
    expect(formatDate("לא תאריך")).toBe("לא תאריך");
  });
});

describe("דוח להעתקה", () => {
  const report = buildReport(people, DEFAULT_POLICY, options);

  it("מתחיל בשם הישיבה ובתאריך", () => {
    expect(report.split("\n")[0]).toBe("מליאה — 5.11.2026");
  });

  it("מקבץ לפי סטטוס, עם מספר בכל מקטע", () => {
    expect(report).toContain("מגיע/ה (1):");
    expect(report).toContain("מאחר/ת (1):");
    expect(report).toContain("יוצא/ת מוקדם (1):");
    expect(report).toContain("לא מגיע/ה (1):");
    expect(report).toContain("אי מענה (1):");
    expect(report).toContain("לא נקבע (1):");
  });

  it("כולל דקות איחור ושעת יציאה", () => {
    expect(report).toContain("• יוסי — 15 דק׳, מוצדק");
    expect(report).toContain("• רות — 20:30, לא מוצדק");
  });

  it("כולל הצדקה וסיבה בחיסור", () => {
    expect(report).toContain("• אבי — לא מוצדק, עבודה");
  });

  it("מציין באי מענה אם הגיע בפועל", () => {
    expect(report).toContain("• נועה — לא הגיע");
  });

  it('שורת "מגיעים" סופרת גם מאחרים וגם יוצאים מוקדם', () => {
    expect(report).toContain("מגיעים: 3 מתוך 6");
  });

  it("אפשר לכבות את שורת הסיכום", () => {
    const without = buildReport(people, DEFAULT_POLICY, { ...options, showTotals: false });
    expect(without).not.toContain("מגיעים:");
  });

  it("מקטע ריק אינו מופיע בכלל", () => {
    const onlyPresent = buildReport([people[0]!], DEFAULT_POLICY, options);
    expect(onlyPresent).toContain("מגיע/ה (1):");
    expect(onlyPresent).not.toContain("מאחר/ת");
    expect(onlyPresent).not.toContain("אי מענה");
  });

  it("הערת הישיבה מופיעה מתחת לכותרת", () => {
    const withNotes = buildReport(people, DEFAULT_POLICY, { ...options, notes: "ישיבה קצרה" });
    expect(withNotes.split("\n").slice(0, 3).join("\n")).toContain("ישיבה קצרה");
  });

  it("בלי אנשים מחזיר רק כותרת וסיכום אפס", () => {
    const empty = buildReport([], DEFAULT_POLICY, options);
    expect(empty).toContain("מליאה — 5.11.2026");
    expect(empty).toContain("מגיעים: 0 מתוך 0");
  });
});

describe("whatsappLink", () => {
  it("מקודד את הטקסט לכתובת", () => {
    const link = whatsappLink("שלום עולם");
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1]!)).toBe("שלום עולם");
  });
});
