import { randomUUID } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
dotenv.config({ path: join(root, ".env.local"), quiet: true });

export const DB_URL = process.env["SUPABASE_DB_URL"] ?? "";
export const hasDb = DB_URL.length > 0;

/** כל חשבונות הבדיקה נושאים את הסיומת הזאת. */
export const TEST_EMAIL_SUFFIX = "@rls-test.mazcal.invalid";

/**
 * מזהה ייחודי לקובץ בדיקות הזה. vitest מריץ קבצים במקביל מול אותו מסד,
 * ולכן כל קובץ מנקה אך ורק את החשבונות שהוא עצמו יצר.
 */
export const RUN_ID = randomUUID().slice(0, 8);

export function createClient(): pg.Client {
  return new pg.Client({
    connectionString: DB_URL,
    ssl: { rejectUnauthorized: false },
    application_name: "mazcal-rls-tests",
  });
}

/**
 * יוצר משתמש בדיקה ישירות ב-auth.users, כדי ש-handle_new_user ירוץ
 * ויקים לו פרופיל, הגדרות וחמש הקבוצות הקבועות.
 */
export async function createTestUser(client: pg.Client, label: string): Promise<string> {
  const id = randomUUID();
  await client.query(
    `insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
     values ($1, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', $2, '{}'::jsonb, $3::jsonb, now(), now())`,
    [
      id,
      `${label}-${RUN_ID}-${id.slice(0, 8)}${TEST_EMAIL_SUFFIX}`,
      JSON.stringify({ full_name: label }),
    ],
  );
  return id;
}

/** מוחק רק את חשבונות הבדיקה של הריצה הזאת. */
export async function cleanupTestUsers(client: pg.Client): Promise<void> {
  await client.query("delete from auth.users where email like $1", [
    `%-${RUN_ID}-%${TEST_EMAIL_SUFFIX}`,
  ]);
}

/** מנקה שאריות מריצות קודמות שנקטעו. לא נוגע בריצות שרצות עכשיו. */
export async function cleanupStaleTestUsers(client: pg.Client): Promise<void> {
  await client.query(
    "delete from auth.users where email like $1 and created_at < now() - interval '1 hour'",
    [`%${TEST_EMAIL_SUFFIX}`],
  );
}

/**
 * מריץ שאילתות בתוך טרנזקציה, בזהות של משתמש מסוים (או אנונימי),
 * בדיוק כמו פנייה דרך ה-API. כך ה-RLS נבדק באמת.
 */
export async function asUser<T>(
  client: pg.Client,
  userId: string | null,
  fn: (db: pg.Client) => Promise<T>,
): Promise<T> {
  await client.query("begin");
  try {
    await client.query("select set_config('role', $1, true)", [
      userId ? "authenticated" : "anon",
    ]);
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(
        userId ? { sub: userId, role: "authenticated" } : { role: "anon" },
      ),
    ]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}

/** מצפה שהפעולה תיחסם. מחזיר את קוד השגיאה של Postgres. */
export async function expectDenied(action: () => Promise<unknown>): Promise<string> {
  try {
    await action();
  } catch (error) {
    return (error as { code?: string }).code ?? "unknown";
  }
  throw new Error("הפעולה הצליחה למרות שהיא הייתה אמורה להיחסם");
}
