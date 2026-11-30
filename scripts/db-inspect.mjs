/**
 * מציג מה יש במסד הנתונים לכל חשבון. לבדיקה ידנית בלבד.
 *
 *   node scripts/db-inspect.mjs
 */
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(root, ".env.local"), quiet: true });

const TEST_SUFFIX = "%@rls-test.mazcal.invalid";

const client = new pg.Client({
  connectionString: process.env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
  application_name: "mazcal-db-inspect",
});
await client.connect();

const { rows: users } = await client.query(
  `select id, email, raw_app_meta_data ->> 'provider' as provider, created_at
   from auth.users
   where email not like $1
   order by created_at`,
  [TEST_SUFFIX],
);

console.log(`חשבונות: ${users.length}`);

for (const user of users) {
  const one = async (sql, params) => (await client.query(sql, params)).rows;

  const profile = await one(
    "select full_name is not null as has_name, avatar_url is not null as has_avatar from public.profiles where id = $1",
    [user.id],
  );
  const settings = await one(
    "select late_threshold_minutes, late_over_threshold_mode, guide_seen from public.settings where owner_id = $1",
    [user.id],
  );
  const groups = await one(
    "select name, system_key, auto_rule from public.groups where owner_id = $1 and deleted_at is null order by sort_order",
    [user.id],
  );
  const counts = await one(
    `select
       (select count(*) from public.people where owner_id = $1 and deleted_at is null)::int as people,
       (select count(*) from public.meetings where owner_id = $1 and deleted_at is null)::int as meetings,
       (select count(*) from public.attendance where owner_id = $1)::int as attendance,
       (select count(*) from public.policy_rules where owner_id = $1 and deleted_at is null)::int as rules,
       (select count(*) from public.checklists where owner_id = $1 and deleted_at is null)::int as checklists`,
    [user.id],
  );

  console.log(`\n  ספק כניסה: ${user.provider}   נוצר: ${user.created_at.toISOString().slice(0, 16)}`);
  console.log(`  פרופיל:   ${profile[0] ? `שם ${profile[0].has_name ? "כן" : "לא"}, תמונה ${profile[0].has_avatar ? "כן" : "לא"}` : "חסר"}`);
  console.log(
    `  הגדרות:   ${settings[0] ? `סף איחור ${settings[0].late_threshold_minutes ?? "ללא"}, מדריך נצפה: ${settings[0].guide_seen ? "כן" : "לא"}` : "חסר"}`,
  );
  console.log(
    `  קבוצות:   ${groups.map((g) => `${g.name} [${g.system_key ?? "משלך"}/${g.auto_rule ?? "ידני"}]`).join("  ·  ")}`,
  );
  console.log(
    `  תוכן:     אנשים ${counts[0].people} · ישיבות ${counts[0].meetings} · רשומות נוכחות ${counts[0].attendance} · סעיפי תקנון ${counts[0].rules} · רשימות ${counts[0].checklists}`,
  );
}

const { rows: leftovers } = await client.query(
  "select count(*)::int as n from auth.users where email like $1",
  [TEST_SUFFIX],
);
console.log(`\nשאריות חשבונות בדיקה: ${leftovers[0].n}`);

await client.end();
