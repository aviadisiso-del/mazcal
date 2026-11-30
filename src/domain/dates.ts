/** עזרי תאריכים. התאריכים באפליקציה הם ISO (yyyy-mm-dd) ללא שעה. */

/** היום, לפי השעון של המכשיר ולא לפי UTC. */
export function todayIso(): string {
  const now = new Date();
  return toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function toIso(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** מציג תאריך ISO בצורה שקוראים בה בעברית: 5.11.2026 */
export function formatDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const [, year, month, day] = match;
  return `${Number(day)}.${Number(month)}.${year}`;
}

/** הפרש בחודשים, לחישוב טווח של סעיפי תקנון. */
export function monthsBetween(fromIso: string, toIsoDate: string): number {
  const from = new Date(`${fromIso}T00:00:00`);
  const to = new Date(`${toIsoDate}T00:00:00`);
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
}

/** התאריך שהיה לפני X חודשים, לחישוב חלון זמן. */
export function monthsAgo(isoDate: string, months: number): string {
  const date = new Date(`${isoDate}T00:00:00`);
  date.setMonth(date.getMonth() - months);
  return toIso(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}
