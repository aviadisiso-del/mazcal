/**
 * חמש הקבוצות הקבועות. אי אפשר למחוק אותן, והמפתח שלהן הוא
 * המזהה היציב שלהן בכל מקום: בייבוא, בייצוא ובמסד הנתונים.
 */
export const SYSTEM_GROUP_KEYS = ["plenum", "secretariat", "ethics", "youth", "spokesperson"] as const;

export type SystemGroupKey = (typeof SYSTEM_GROUP_KEYS)[number];

/**
 * חברות אוטומטית בקבוצה:
 * "all" — כל האנשים · "officers" — כל מי שיש לו תפקיד · null — שיוך ידני.
 */
export type GroupAutoRule = "all" | "officers" | null;

export interface SystemGroupInfo {
  key: SystemGroupKey;
  /** שם הקבוצה, וגם שם הגיליון בייצוא ובייבוא האקסל */
  name: string;
  autoRule: GroupAutoRule;
  /** סדר ברירת מחדל בתצוגה; ניתן לשינוי בגרירה */
  sortOrder: number;
}

export const SYSTEM_GROUPS: ReadonlyArray<SystemGroupInfo> = [
  { key: "plenum", name: "מליאה", autoRule: "all", sortOrder: 0 },
  { key: "secretariat", name: "מזכירות", autoRule: "officers", sortOrder: 1 },
  { key: "ethics", name: "אתיקה משפטית", autoRule: null, sortOrder: 2 },
  { key: "youth", name: 'נו"ק', autoRule: null, sortOrder: 3 },
  { key: "spokesperson", name: "דוברות", autoRule: null, sortOrder: 4 },
];

const BY_KEY = new Map<SystemGroupKey, SystemGroupInfo>(
  SYSTEM_GROUPS.map((group) => [group.key, group]),
);

export function getSystemGroup(key: SystemGroupKey): SystemGroupInfo {
  const group = BY_KEY.get(key);
  if (!group) throw new Error(`קבוצה קבועה לא מוכרת: ${key}`);
  return group;
}

/**
 * מתאים שם גיליון מאקסל לקבוצה קבועה.
 * מנקה רווחים כפולים וגרשיים, כדי ש'נו"ק', 'נו”ק' ו'נו_ק' יזוהו כאותה קבוצה.
 */
export function normalizeGroupName(name: string): string {
  return name
    .replace(/[׳״"'`´’”“]/g, "")
    .replace(/[_\-\s]+/g, " ")
    .trim();
}

const squash = (value: string): string => normalizeGroupName(value).replace(/\s+/g, "");

export function findSystemGroupByName(name: string): SystemGroupInfo | undefined {
  const needle = normalizeGroupName(name);
  const exact = SYSTEM_GROUPS.find((group) => normalizeGroupName(group.name) === needle);
  if (exact) return exact;

  // גיבוי: גם בלי רווחים בכלל, כדי שגם "נו_ק" ו"אתיקהמשפטית" יזוהו.
  const squashed = squash(name);
  return SYSTEM_GROUPS.find((group) => squash(group.name) === squashed);
}
