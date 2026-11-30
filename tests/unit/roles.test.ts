import { describe, expect, it } from "vitest";

import {
  NO_ROLE_RANK,
  ROLE_KEYS,
  comparePeople,
  getRole,
  isRoleKey,
  seniorityRank,
  sortPeople,
  sortRoles,
} from "@/domain/roles";

describe("סדר התפקידים", () => {
  it("שבעה תפקידים בסדר הבכירות המוגדר", () => {
    expect(ROLE_KEYS).toEqual([
      "chair",
      "vice_chair",
      "secretary_general",
      "youth_chair",
      "ethics_chair",
      "spokesperson_chair",
      "comptroller",
    ]);
  });

  it("התוויות בעברית תואמות את הסדר", () => {
    expect(ROLE_KEYS.map((key) => getRole(key).label)).toEqual([
      'יו"ר',
      'סיו"ר',
      'מזכ"ל',
      'יו"ר נו"ק',
      'יו"ר אתיקה',
      'יו"ר דוברות',
      "מבקר",
    ]);
  });

  it("לכל תפקיד דרגה עולה לפי המקום ברשימה", () => {
    expect(ROLE_KEYS.map((key) => getRole(key).rank)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("מזהה מפתח תפקיד תקין ודוחה מפתח שאינו קיים", () => {
    expect(isRoleKey("chair")).toBe(true);
    expect(isRoleKey("president")).toBe(false);
  });
});

describe("seniorityRank", () => {
  it("בלי תפקיד — הדרגה היא אחרי כל בעלי התפקידים", () => {
    expect(seniorityRank([])).toBe(NO_ROLE_RANK);
    expect(NO_ROLE_RANK).toBe(7);
  });

  it("כמה תפקידים — נקבע לפי הבכיר שבהם", () => {
    expect(seniorityRank(["comptroller", "chair"])).toBe(0);
    expect(seniorityRank(["ethics_chair", "youth_chair"])).toBe(3);
  });

  it("מתעלם מתפקיד לא מוכר ולא נופל עליו", () => {
    expect(seniorityRank(["לא-קיים", "vice_chair"])).toBe(1);
    expect(seniorityRank(["לא-קיים"])).toBe(NO_ROLE_RANK);
  });
});

describe("sortRoles", () => {
  it("מסדר את תפקידי האדם מהבכיר לפחות בכיר ומסנן לא מוכרים", () => {
    expect(sortRoles(["comptroller", "zzz", "vice_chair", "chair"]).map((r) => r.key)).toEqual([
      "chair",
      "vice_chair",
      "comptroller",
    ]);
  });
});

describe("מיון אנשים", () => {
  const people = [
    { id: "a", sort_order: 3, roles: [] as string[] },
    { id: "b", sort_order: 1, roles: ["comptroller"] },
    { id: "c", sort_order: 2, roles: ["chair"] },
    { id: "d", sort_order: 0, roles: [] as string[] },
    { id: "e", sort_order: 5, roles: ["secretary_general", "comptroller"] },
  ];

  it("בעלי תפקידים לפי בכירות, ואחריהם הנציגים לפי הסדר הידני", () => {
    expect(sortPeople(people).map((p) => p.id)).toEqual(["c", "e", "b", "d", "a"]);
  });

  it("באותה דרגה — לפי הסדר הידני", () => {
    const sameRank = [
      { id: "x", sort_order: 9, roles: ["chair"] },
      { id: "y", sort_order: 2, roles: ["chair"] },
    ];
    expect(sortPeople(sameRank).map((p) => p.id)).toEqual(["y", "x"]);
  });

  it("לא משנה את המערך המקורי", () => {
    const original = [...people];
    sortPeople(people);
    expect(people).toEqual(original);
  });

  it("comparePeople מחזיר אפס לשני אנשים שווים לגמרי במיון", () => {
    const a = { sort_order: 4, roles: ["chair"] };
    const b = { sort_order: 4, roles: ["chair"] };
    expect(comparePeople(a, b)).toBe(0);
  });
});
