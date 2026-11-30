/**
 * ניקוי טקסט עברי להשוואה ולחיפוש.
 *
 * הכללים כאן משמשים גם את התאמת השמות בייבוא האקסל, ולכן הם מוגדרים
 * במקום אחד ונבדקים: שינוי כאן משנה גם את מי שהייבוא מזהה כאותו אדם.
 */

/** ניקוד וטעמים */
const HEBREW_MARKS = /[֑-ׇ]/g;

/** גרש, גרשיים, מרכאות ואפוסטרופים בכל הווריאציות */
const QUOTES = /["'`´‘’“”׳״]/g;

/** תווי כיווניות בלתי נראים שנדבקים לטקסט מועתק */
const DIRECTION_MARKS = /[‎‏‪-‮⁦-⁩​﻿]/g;

/**
 * צורה מנורמלת להשוואת שמות: בלי ניקוד, בלי גרשיים, בלי תווים נסתרים,
 * ורווח יחיד בין מילים. "אבי כהן", "אבי  כהן" ו-'אבי כה"ן' ייראו שונים —
 * גרשיים נמחקים, ולכן האחרון יהפוך ל"אבי כהן" גם הוא.
 */
export function normalizeName(value: string): string {
  return value
    .normalize("NFKC")
    .replace(DIRECTION_MARKS, "")
    .replace(HEBREW_MARKS, "")
    .replace(QUOTES, "")
    .replace(/[\s ]+/g, " ")
    .trim();
}

/** כמו normalizeName, ובנוסף אדיש לאותיות גדולות וקטנות — לחיפוש חופשי. */
export function normalizeForSearch(value: string): string {
  return normalizeName(value).toLocaleLowerCase("he-IL");
}

/**
 * מרחק עריכה, לזיהוי שמות דומים בייבוא.
 * מוגבל ל-maxDistance כדי לא לבזבז זמן על מחרוזות רחוקות.
 */
export function editDistance(a: string, b: string, maxDistance = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > maxDistance) return maxDistance + 1;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);

  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let rowMin = i;

    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const value = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }

    if (rowMin > maxDistance) return maxDistance + 1;
    previous = current;
  }

  return previous[b.length] ?? maxDistance + 1;
}

/** האם שני שמות דומים מספיק כדי להציג אותם להחלטה של המשתמש. */
export function areNamesSimilar(a: string, b: string): boolean {
  const left = normalizeForSearch(a);
  const right = normalizeForSearch(b);
  if (!left || !right) return false;
  if (left === right) return true;

  const threshold = Math.min(2, Math.floor(Math.min(left.length, right.length) / 3));
  if (threshold === 0) return false;
  return editDistance(left, right, threshold) <= threshold;
}
