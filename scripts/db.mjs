/**
 * כלי מסד הנתונים: החלת מיגרציות והרצת SQL מול הפרויקט ב-Supabase.
 *
 *   node scripts/db.mjs push      — מחיל מיגרציות שעוד לא הוחלו
 *   node scripts/db.mjs status    — מראה מה הוחל ומה ממתין
 *   node scripts/db.mjs reset     — מוחק את סכימת public ומחיל הכול מחדש
 *
 * מחרוזת החיבור נקראת מ-SUPABASE_DB_URL שב-.env.local, ולא נכתבת לשום פלט.
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import dotenv from "dotenv";
import pg from "pg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
dotenv.config({ path: join(root, ".env.local"), quiet: true });

const BREAK = String.fromCharCode(10);

const MIGRATIONS_DIR = join(root, "supabase", "migrations");

function connectionString() {
  const url = process.env.SUPABASE_DB_URL;
  if (!url) {
    console.error(
      [
        "חסר SUPABASE_DB_URL בקובץ .env.local.",
        "",
        "איפה למצוא אותו: Supabase -> Project Settings -> Database ->",
        'Connection string -> לשונית "Session pooler" -> העתק את ה-URI,',
        "והחלף את [YOUR-PASSWORD] בסיסמת מסד הנתונים שיצרת בהקמת הפרויקט.",
      ].join("\n"),
    );
    process.exit(2);
  }
  if (url.includes("[YOUR-DATABASE-PASSWORD]")) {
    console.error(
      [
        "מחרוזת החיבור ב-.env.local עדיין מכילה את מציין המקום [YOUR-DATABASE-PASSWORD].",
        "צריך להחליף אותו בסיסמת מסד הנתונים האמיתית (כולל הסוגריים המרובעים).",
        "",
        "שכחת את הסיסמה? Supabase -> כפתור Connect בראש הדף -> Reset database password.",
        "יש בסיסמה את אחד התווים & # ? / @ : או רווח? צריך לקודד אותם ב-URI.",
      ].join(BREAK),
    );
    process.exit(2);
  }
  return url;
}

function migrationFiles() {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(MIGRATIONS_DIR, name), "utf8") }));
}

async function withClient(fn) {
  const client = new pg.Client({
    connectionString: connectionString(),
    ssl: { rejectUnauthorized: false },
    application_name: "mazcal-db-tool",
  });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

async function ensureLedger(client) {
  await client.query(`
    create table if not exists public.schema_migrations (
      version text primary key,
      applied_at timestamptz not null default now()
    )
  `);
}

async function appliedVersions(client) {
  const { rows } = await client.query("select version from public.schema_migrations");
  return new Set(rows.map((row) => row.version));
}

async function push(client) {
  await ensureLedger(client);
  const applied = await appliedVersions(client);
  const pending = migrationFiles().filter((file) => !applied.has(file.name));

  if (pending.length === 0) {
    console.log("אין מיגרציות חדשות. מסד הנתונים מעודכן.");
    return;
  }

  for (const file of pending) {
    process.stdout.write(`מחיל ${file.name} ... `);
    try {
      await client.query("begin");
      await client.query(file.sql);
      await client.query("insert into public.schema_migrations (version) values ($1)", [file.name]);
      await client.query("commit");
      console.log("הוחל");
    } catch (error) {
      await client.query("rollback");
      console.log("נכשל");
      console.error(`\n${error.message}`);
      if (error.position) {
        const upto = file.sql.slice(0, Number(error.position));
        const line = upto.split("\n").length;
        console.error(`בשורה ${line} של ${file.name}:`);
        console.error(
          file.sql
            .split("\n")
            .slice(Math.max(0, line - 4), line + 2)
            .map((text, i) => `  ${Math.max(1, line - 3) + i}| ${text}`)
            .join("\n"),
        );
      }
      process.exitCode = 1;
      return;
    }
  }
}

async function status(client) {
  await ensureLedger(client);
  const applied = await appliedVersions(client);
  for (const file of migrationFiles()) {
    console.log(`${applied.has(file.name) ? "הוחל  " : "ממתין "} ${file.name}`);
  }
}

async function reset(client) {
  console.log("מוחק את סכימת public ומחיל הכול מחדש...");
  await client.query("drop schema if exists public cascade");
  await client.query("create schema public");
  await client.query("grant usage on schema public to postgres, anon, authenticated, service_role");
  await client.query("grant all on schema public to postgres, service_role");
  await client.query(`
    do $$
    declare r record;
    begin
      for r in
        select t.tgname, c.relname
        from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        join pg_namespace n on n.oid = c.relnamespace
        where n.nspname = 'auth' and not t.tgisinternal
      loop
        execute format('drop trigger if exists %I on auth.%I', r.tgname, r.relname);
      end loop;
    end
    $$;
  `);
  await push(client);
}

const command = process.argv[2] ?? "status";
const commands = { push, status, reset };

if (!commands[command]) {
  console.error(`פקודה לא מוכרת: ${command}. אפשר: push, status, reset`);
  process.exit(2);
}

await withClient(commands[command]);
