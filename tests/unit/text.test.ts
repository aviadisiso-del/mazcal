import { describe, expect, it } from "vitest";

import { areNamesSimilar, editDistance, normalizeForSearch, normalizeName } from "@/lib/text";

describe("normalizeName", () => {
  it("מאחד רווחים כפולים ומוריד רווחים בקצוות", () => {
    expect(normalizeName("  אבי   כהן  ")).toBe("אבי כהן");
  });

  it("מוריד גרשיים בכל הווריאציות", () => {
    expect(normalizeName('נו"ק')).toBe("נוק");
    expect(normalizeName("נו׳ק")).toBe("נוק");
    expect(normalizeName("נו”ק")).toBe("נוק");
    expect(normalizeName("נו'ק")).toBe("נוק");
  });

  it("מוריד ניקוד", () => {
    expect(normalizeName("שָׁלוֹם")).toBe("שלום");
  });

  it("מוריד תווי כיווניות נסתרים שמגיעים מהעתקה", () => {
    expect(normalizeName("‏אבי כהן‎")).toBe("אבי כהן");
  });

  it("מטפל ברווח קשיח כמו ברווח רגיל", () => {
    expect(normalizeName("אבי כהן")).toBe("אבי כהן");
  });

  it("לא משנה שם שכבר נקי", () => {
    expect(normalizeName("דנה לוי")).toBe("דנה לוי");
  });
});

describe("normalizeForSearch", () => {
  it("אדיש לאותיות גדולות באנגלית", () => {
    expect(normalizeForSearch("Dana LEVI")).toBe("dana levi");
  });
});

describe("editDistance", () => {
  it("אפס למחרוזות זהות", () => {
    expect(editDistance("אבי", "אבי")).toBe(0);
  });

  it("סופר החלפה, הוספה ומחיקה", () => {
    expect(editDistance("אבי", "אבו")).toBe(1);
    expect(editDistance("אבי", "אביב")).toBe(1);
    expect(editDistance("אביב", "אבי")).toBe(1);
  });

  it("נעצר מוקדם כשהמרחק גדול מהסף", () => {
    expect(editDistance("אבי", "מרדכי", 2)).toBeGreaterThan(2);
  });
});

describe("areNamesSimilar", () => {
  it("זהה אחרי ניקוי נחשב דומה", () => {
    expect(areNamesSimilar('אבי כה"ן', "אבי כהן")).toBe(true);
    expect(areNamesSimilar("  דנה  לוי ", "דנה לוי")).toBe(true);
  });

  it("הבדל של אות אחת בשם ארוך נחשב דומה", () => {
    expect(areNamesSimilar("יונתן כהן", "יונתן כהנא")).toBe(true);
  });

  it("שמות שונים לגמרי אינם דומים", () => {
    expect(areNamesSimilar("אבי כהן", "מרים לוי")).toBe(false);
  });

  it("שמות קצרים ושונים אינם מאוחדים בטעות", () => {
    expect(areNamesSimilar("דן", "רן")).toBe(false);
  });

  it("מחרוזת ריקה אינה דומה לכלום", () => {
    expect(areNamesSimilar("", "אבי")).toBe(false);
  });
});
