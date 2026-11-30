import {
  Crown,
  HeartHandshake,
  Megaphone,
  NotebookPen,
  Scale,
  SearchCheck,
  Star,
  type LucideIcon,
} from "lucide-react";

/**
 * שבעת התפקידים, בסדר הבכירות המחייב. הסדר במערך הוא סדר הבכירות:
 * המיקום במערך הוא הדרגה, ואין לשנות אותו בלי לשנות את המיון בכל האפליקציה.
 */
export const ROLE_KEYS = [
  "chair",
  "vice_chair",
  "secretary_general",
  "youth_chair",
  "ethics_chair",
  "spokesperson_chair",
  "comptroller",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export interface RoleInfo {
  key: RoleKey;
  label: string;
  /** דרגת בכירות; 0 = הבכיר ביותר */
  rank: number;
  color: string;
  icon: LucideIcon;
}

const ROLE_DEFS: ReadonlyArray<Omit<RoleInfo, "rank">> = [
  { key: "chair", label: 'יו"ר', color: "#af52de", icon: Crown },
  { key: "vice_chair", label: 'סיו"ר', color: "#5856d6", icon: Star },
  { key: "secretary_general", label: 'מזכ"ל', color: "#007aff", icon: NotebookPen },
  { key: "youth_chair", label: 'יו"ר נו"ק', color: "#34c759", icon: HeartHandshake },
  { key: "ethics_chair", label: 'יו"ר אתיקה', color: "#ff9500", icon: Scale },
  { key: "spokesperson_chair", label: 'יו"ר דוברות', color: "#ff2d55", icon: Megaphone },
  { key: "comptroller", label: "מבקר", color: "#8e8e93", icon: SearchCheck },
];

export const ROLES: ReadonlyArray<RoleInfo> = ROLE_DEFS.map((def, index) => ({
  ...def,
  rank: index,
}));

const ROLE_BY_KEY = new Map<RoleKey, RoleInfo>(ROLES.map((role) => [role.key, role]));

export function getRole(key: RoleKey): RoleInfo {
  const role = ROLE_BY_KEY.get(key);
  if (!role) throw new Error(`תפקיד לא מוכר: ${key}`);
  return role;
}

export function isRoleKey(value: string): value is RoleKey {
  return ROLE_BY_KEY.has(value as RoleKey);
}

/** מי שאין לו אף תפקיד. */
export const NO_ROLE_LABEL = "נציג";

/** דרגה של מי שאין לו תפקיד: אחרי כל בעלי התפקידים. */
export const NO_ROLE_RANK = ROLE_KEYS.length;

/**
 * הדרגה של אדם היא הדרגה של התפקיד הבכיר שיש לו.
 * תפקיד שאינו מוכר נתעלם ממנו ולא נפיל עליו את המיון.
 */
export function seniorityRank(roles: readonly string[]): number {
  let best: number = NO_ROLE_RANK;
  for (const key of roles) {
    if (!isRoleKey(key)) continue;
    const { rank } = getRole(key);
    if (rank < best) best = rank;
  }
  return best;
}

/** התפקידים של אדם, מסודרים מהבכיר לפחות בכיר, בלי תפקידים לא מוכרים. */
export function sortRoles(roles: readonly string[]): RoleInfo[] {
  return roles
    .filter(isRoleKey)
    .map(getRole)
    .sort((a, b) => a.rank - b.rank);
}

export interface SortablePerson {
  /** סדר ידני שנקבע בגרירה. אותו שם כמו בעמודה במסד, בלי שכבת תרגום. */
  sort_order: number;
  roles: readonly string[];
}

/**
 * המיון המחייב בכל מסך: בעלי תפקידים לפי בכירות, ובתוך אותה דרגה
 * לפי הסדר הידני. ממיין עותק ולא פוגע במערך המקורי.
 */
export function comparePeople(a: SortablePerson, b: SortablePerson): number {
  const rankDiff = seniorityRank(a.roles) - seniorityRank(b.roles);
  if (rankDiff !== 0) return rankDiff;
  return a.sort_order - b.sort_order;
}

export function sortPeople<T extends SortablePerson>(people: readonly T[]): T[] {
  return [...people].sort(comparePeople);
}
