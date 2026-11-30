import { describe, expect, it } from "vitest";

import {
  SYSTEM_GROUPS,
  SYSTEM_GROUP_KEYS,
  findSystemGroupByName,
  getSystemGroup,
  normalizeGroupName,
} from "@/domain/groups";

describe("הקבוצות הקבועות", () => {
  it("חמש קבוצות, בשמות ובסדר שנקבעו", () => {
    expect(SYSTEM_GROUPS.map((g) => g.name)).toEqual([
      "מליאה",
      "מזכירות",
      "אתיקה משפטית",
      'נו"ק',
      "דוברות",
    ]);
    expect(SYSTEM_GROUP_KEYS).toHaveLength(5);
  });

  it("למליאה חברות אוטומטית של כולם, ולמזכירות של בעלי התפקידים", () => {
    expect(getSystemGroup("plenum").autoRule).toBe("all");
    expect(getSystemGroup("secretariat").autoRule).toBe("officers");
  });

  it("שאר הקבוצות בשיוך ידני", () => {
    expect(getSystemGroup("ethics").autoRule).toBeNull();
    expect(getSystemGroup("youth").autoRule).toBeNull();
    expect(getSystemGroup("spokesperson").autoRule).toBeNull();
  });
});

describe("normalizeGroupName", () => {
  it("מנקה גרשיים, קו תחתון ורווחים כפולים", () => {
    expect(normalizeGroupName('נו"ק')).toBe("נוק");
    expect(normalizeGroupName("נו_ק")).toBe("נו ק");
    expect(normalizeGroupName("  אתיקה   משפטית  ")).toBe("אתיקה משפטית");
  });
});

describe("findSystemGroupByName", () => {
  it("מתאים שם גיליון מאקסל לקבוצה קבועה", () => {
    expect(findSystemGroupByName("מליאה")?.key).toBe("plenum");
    expect(findSystemGroupByName("  מזכירות ")?.key).toBe("secretariat");
    expect(findSystemGroupByName("אתיקה  משפטית")?.key).toBe("ethics");
  });

  it('מזהה נו"ק בכל וריאציות הגרשיים שראינו בקבצים', () => {
    for (const variant of ['נו"ק', "נו'ק", "נו”ק", "נו׳ק", "נוק", "נו_ק", "נו ק"]) {
      expect(findSystemGroupByName(variant)?.key).toBe("youth");
    }
  });

  it("שם שאינו קבוצה קבועה מחזיר undefined", () => {
    expect(findSystemGroupByName("ועדת תרבות")).toBeUndefined();
    expect(findSystemGroupByName("מקרא:")).toBeUndefined();
  });
});
