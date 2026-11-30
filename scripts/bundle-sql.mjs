/**
 * מאחד את כל המיגרציות לקובץ אחד שאפשר להדביק ב-SQL Editor של Supabase,
 * למי שאין לו מחרוזת חיבור ישירה למסד הנתונים.
 *
 *   node scripts/bundle-sql.mjs
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");
const target = join(root, "supabase", "apply-in-sql-editor.sql");

const files = readdirSync(migrationsDir)
  .filter((name) => name.endsWith(".sql"))
  .sort();

const guards = files
  .map(
    (name) => `  if exists (select 1 from public.schema_migrations where version = '${name}') then
    raise exception 'המיגרציה % כבר הוחלה. אין מה לעשות.', '${name}';
  end if;`,
  )
  .join("\n");

const header = `-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  מזכ"ל — הרצה ידנית ב-SQL Editor של Supabase                             ║
-- ║                                                                          ║
-- ║  הקובץ הזה נוצר אוטומטית מ-supabase/migrations. אין לערוך אותו ידנית.    ║
-- ║  ליצירה מחדש: npm run db:bundle                                          ║
-- ║  להרצה: Supabase -> SQL Editor -> New query -> להדביק הכול -> Run.       ║
-- ║                                                                          ║
-- ║  אפשר להריץ אותו שוב בבטחה: אם הסכימה כבר הוחלה, הוא יעצור בהודעה        ║
-- ║  ולא ישנה כלום.                                                          ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

create table if not exists public.schema_migrations (
  version text primary key,
  applied_at timestamptz not null default now()
);

do $guard$
begin
${guards}
end
$guard$;
`;

const body = files
  .map((name) => `\n-- ═══ ${name} ═══\n\n${readFileSync(join(migrationsDir, name), "utf8")}`)
  .join("\n");

const footer = `
insert into public.schema_migrations (version)
values
${files.map((name) => `  ('${name}')`).join(",\n")};

select 'הסכימה הוחלה בהצלחה. אפשר לחזור לאפליקציה.' as "תוצאה";
`;

writeFileSync(target, `${header}${body}${footer}`, "utf8");
console.log(`נכתב ${target} מתוך ${files.length} מיגרציות.`);
