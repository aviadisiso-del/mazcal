-- ╔══════════════════════════════════════════════════════════════════════════╗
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
  if exists (select 1 from public.schema_migrations where version = '20261130120000_core_schema.sql') then
    raise exception 'המיגרציה % כבר הוחלה. אין מה לעשות.', '20261130120000_core_schema.sql';
  end if;
  if exists (select 1 from public.schema_migrations where version = '20261130200000_realtime.sql') then
    raise exception 'המיגרציה % כבר הוחלה. אין מה לעשות.', '20261130200000_realtime.sql';
  end if;
end
$guard$;

-- ═══ 20261130120000_core_schema.sql ═══

-- ╔══════════════════════════════════════════════════════════════════════════╗
-- ║  מזכ"ל — סכימת הליבה                                                     ║
-- ║                                                                          ║
-- ║  עקרונות:                                                                ║
-- ║  1. לכל שורה יש owner_id — המשתמש שהנתונים שייכים לו.                    ║
-- ║  2. RLS על כל טבלה, בלי יוצא מן הכלל. ברירת המחדל היא איסור.             ║
-- ║  3. מחיקה היא רכה (deleted_at), כדי שיהיה אפשר לשחזר.                    ║
-- ║  4. כל טבלה מסונכרנת נושאת updated_at (שעון השרת) ו-client_updated_at    ║
-- ║     (שעון המכשיר שביצע את השינוי). עדכון ישן לא דורס עדכון חדש יותר.     ║
-- ╚══════════════════════════════════════════════════════════════════════════╝

-- ───────────────────────────── טיפוסים ─────────────────────────────

-- סדר הערכים הוא סדר הבכירות, ולכן order by role נותן את המיון הנכון.
create type public.role_key as enum (
  'chair',
  'vice_chair',
  'secretary_general',
  'youth_chair',
  'ethics_chair',
  'spokesperson_chair',
  'comptroller'
);

create type public.attendance_status as enum (
  'present',      -- מגיע/ה
  'late',         -- מאחר/ת
  'early_leave',  -- יוצא/ת מוקדם
  'absent',       -- לא מגיע/ה
  'no_answer',    -- אי מענה
  'unset'         -- לא נקבע
);

create type public.group_auto_rule as enum (
  'all',       -- מליאה: כל האנשים
  'officers'   -- מזכירות: כל מי שיש לו תפקיד
);

create type public.policy_rule_type as enum (
  'unjustified_absence_streak',  -- חיסורים לא מוצדקים ברצף
  'unjustified_absence_total',   -- חיסורים לא מוצדקים במצטבר
  'justified_absence_total',     -- חיסורים מוצדקים במצטבר
  'justified_absence_ethics',    -- חיסורים מוצדקים לשיקול ועדת אתיקה
  'unjustified_late_total',      -- איחורים לא מוצדקים
  'justified_late_total',        -- איחורים מוצדקים
  'unjustified_leave_total',     -- יציאות לא מוצדקות
  'justified_leave_total'        -- יציאות מוצדקות
);

create type public.policy_window_kind as enum ('meetings', 'months');

create type public.share_content as enum ('all', 'coming', 'not_coming');

create type public.transfer_status as enum ('pending', 'accepted', 'declined', 'cancelled');

-- מה לעשות באיחור מוצדק שעבר את סף הדקות
create type public.late_over_threshold_mode as enum ('absence_justified', 'late_justified');

-- ───────────────── טבלאות הבסיס (נדרשות לפונקציות העזר) ─────────────────

-- פרופיל לכל משתמש רשום. נוצר אוטומטית בהרשמה.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- שיתוף כל הנתונים של משתמש אחד עם משתמש אחר.
create table public.account_shares (
  owner_id uuid not null references auth.users(id) on delete cascade,
  grantee_id uuid not null references auth.users(id) on delete cascade,
  can_edit boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (owner_id, grantee_id),
  constraint account_shares_not_self check (owner_id <> grantee_id)
);

create index account_shares_grantee_idx on public.account_shares (grantee_id);

-- ───────────────────────────── פונקציות עזר ─────────────────────────────

-- קריאה: הבעלים, או מי ששותף לו בחשבון.
create or replace function public.has_account_access(account uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select account is not null
     and (
       account = (select auth.uid())
       or exists (
         select 1
         from public.account_shares s
         where s.owner_id = account
           and s.grantee_id = (select auth.uid())
       )
     );
$fn$;

-- כתיבה: הבעלים, או מי ששותף לו בחשבון עם הרשאת עריכה.
create or replace function public.has_account_write(account uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select account is not null
     and (
       account = (select auth.uid())
       or exists (
         select 1
         from public.account_shares s
         where s.owner_id = account
           and s.grantee_id = (select auth.uid())
           and s.can_edit
       )
     );
$fn$;

-- חותמת זמן השרת על כל כתיבה.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $fn$
begin
  new.updated_at := now();
  return new;
end;
$fn$;

-- עדכון שנוצר במכשיר לפני העדכון הקיים לא דורס אותו.
-- המכשיר יקבל בתשובה את השורה החדשה יותר ויידע שההעלאה שלו נדחתה.
create or replace function public.skip_stale_update()
returns trigger
language plpgsql
as $fn$
begin
  if new.client_updated_at < old.client_updated_at then
    return old;
  end if;
  new.updated_at := now();
  return new;
end;
$fn$;

-- ───────────────────────────── הגדרות החשבון ─────────────────────────────

create table public.settings (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  -- סף איחור בדקות. null = אין סף, ואז איחור לעולם אינו חיסור.
  late_threshold_minutes integer,
  -- איחור מוצדק שעבר את הסף: חיסור מוצדק, או שנשאר איחור מוצדק.
  late_over_threshold_mode public.late_over_threshold_mode not null default 'absence_justified',
  -- האם "מגיעים X מתוך Y" מופיע בדוח כברירת מחדל
  report_show_totals boolean not null default true,
  guide_seen boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  constraint settings_threshold_positive check (
    late_threshold_minutes is null or late_threshold_minutes > 0
  )
);

-- ───────────────────────────── אנשים ותפקידים ─────────────────────────────

create table public.people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  phone text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint people_name_not_blank check (btrim(name) <> '')
);

create index people_owner_idx on public.people (owner_id) where deleted_at is null;

create table public.person_roles (
  person_id uuid not null references public.people(id) on delete cascade,
  role public.role_key not null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (person_id, role)
);

create index person_roles_owner_idx on public.person_roles (owner_id) where deleted_at is null;

-- ───────────────────────────── קבוצות ─────────────────────────────

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  -- מפתח קבוע לחמש קבוצות המערכת; null לקבוצות שהמשתמש הוסיף.
  system_key text,
  name text not null,
  auto_rule public.group_auto_rule,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint groups_name_not_blank check (btrim(name) <> ''),
  constraint groups_system_key_known check (
    system_key is null
    or system_key in ('plenum', 'secretariat', 'ethics', 'youth', 'spokesperson')
  )
);

create unique index groups_owner_system_key_idx
  on public.groups (owner_id, system_key)
  where system_key is not null;

create index groups_owner_idx on public.groups (owner_id) where deleted_at is null;

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  -- true כשהשיוך נוצר מכלל אוטומטי ולא בידי המשתמש
  auto boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  primary key (group_id, person_id)
);

create index group_members_person_idx on public.group_members (person_id) where deleted_at is null;
create index group_members_owner_idx on public.group_members (owner_id) where deleted_at is null;

-- ───────────────────────── ייבוא, ישיבות ונוכחות ─────────────────────────

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  filename text not null,
  -- מה נוצר בייבוא: מספרי ישיבות, אנשים ורשומות. לתצוגה ולביטול.
  stats jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);

create index import_batches_owner_idx on public.import_batches (owner_id);

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  name text not null,
  date date not null,
  notes text,
  import_batch_id uuid references public.import_batches(id) on delete set null,
  -- מפתח יציב לישיבה שיובאה, כדי שייבוא חוזר של אותו קובץ לא ייצור כפילות.
  -- null לישיבה שנוצרה באפליקציה.
  import_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint meetings_name_not_blank check (btrim(name) <> '')
);

create unique index meetings_owner_import_key_idx
  on public.meetings (owner_id, import_key)
  where import_key is not null;

create index meetings_group_date_idx on public.meetings (group_id, date) where deleted_at is null;
create index meetings_owner_idx on public.meetings (owner_id) where deleted_at is null;

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  meeting_id uuid not null references public.meetings(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  status public.attendance_status not null default 'unset',
  -- מוצדק / לא מוצדק. רלוונטי לאיחור, ליציאה מוקדמת ולחיסור.
  justified boolean,
  late_minutes integer,
  leave_time time,
  -- לאי מענה: האם הגיע בפועל
  arrived boolean,
  reason text,
  notes text,
  -- איחור שעבר את סף הדקות ולכן נספר כחיסור
  late_counts_as_absence boolean not null default false,
  -- התווית המקורית מקובץ האקסל, כשהרשומה הגיעה מייבוא. null לרשומה שנוצרה באפליקציה.
  source_label text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  unique (meeting_id, person_id),

  -- פרטי חובה. רשומה מיובאת פטורה מדקות ומשעה, כי הייצוא לא שמר אותן,
  -- ואסור להמציא אותן.
  constraint attendance_late_details check (
    status <> 'late'
    or (justified is not null and (late_minutes is not null or source_label is not null))
  ),
  constraint attendance_leave_details check (
    status <> 'early_leave'
    or (justified is not null and (leave_time is not null or source_label is not null))
  ),
  constraint attendance_absent_details check (
    status <> 'absent' or justified is not null
  ),
  constraint attendance_no_answer_details check (
    status <> 'no_answer' or arrived is not null
  ),
  constraint attendance_minutes_positive check (
    late_minutes is null or late_minutes > 0
  )
);

create index attendance_meeting_idx on public.attendance (meeting_id);
create index attendance_person_idx on public.attendance (person_id);
create index attendance_owner_idx on public.attendance (owner_id);

-- ───────────────────── הישיבה הפעילה, לפני שמירה ─────────────────────

-- טיוטה אחת לכל קבוצה, מסונכרנת בין המכשירים.
create table public.drafts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  name text,
  date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  primary key (owner_id, group_id)
);

-- בטיוטה אין אילוצי חובה: ממלאים אותה בהדרגה, והבדיקה נעשית בשמירה.
create table public.draft_attendance (
  owner_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  status public.attendance_status not null default 'unset',
  justified boolean,
  late_minutes integer,
  leave_time time,
  arrived boolean,
  reason text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  primary key (owner_id, group_id, person_id)
);

create index draft_attendance_group_idx on public.draft_attendance (owner_id, group_id);

-- ───────────────────────────── סעיפי תקנון ─────────────────────────────

create table public.policy_rules (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  type public.policy_rule_type not null,
  -- כמה אירועים צריך כדי שהסעיף יידלק
  threshold integer not null,
  window_kind public.policy_window_kind not null default 'months',
  window_value integer not null default 3,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint policy_rules_name_not_blank check (btrim(name) <> ''),
  constraint policy_rules_threshold_positive check (threshold > 0),
  constraint policy_rules_window_positive check (window_value > 0)
);

create index policy_rules_owner_idx on public.policy_rules (owner_id) where deleted_at is null;

-- סימון "טופל" על התראה. נשמר בענן, כדי שלא תקפוץ שוב במכשיר אחר.
create table public.policy_alerts_handled (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  rule_id uuid not null references public.policy_rules(id) on delete cascade,
  -- עד לאיזו ישיבה ההתראה טופלה; התראה על ישיבה מאוחרת יותר תידלק מחדש.
  handled_through date,
  note text,
  handled_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (person_id, rule_id)
);

create index policy_alerts_owner_idx on public.policy_alerts_handled (owner_id) where deleted_at is null;

-- ───────────────────────────── רשימות מעקב ─────────────────────────────

create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  -- null = כל האנשים, ולא קבוצה מסוימת
  group_id uuid references public.groups(id) on delete set null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint checklists_name_not_blank check (btrim(name) <> '')
);

create index checklists_owner_idx on public.checklists (owner_id) where deleted_at is null;

create table public.checklist_items (
  checklist_id uuid not null references public.checklists(id) on delete cascade,
  person_id uuid not null references public.people(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  checked boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  client_updated_at timestamptz not null default now(),
  primary key (checklist_id, person_id)
);

create index checklist_items_owner_idx on public.checklist_items (owner_id);

-- ───────────────────── קישורי שיתוף והעברת חשבון ─────────────────────

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  -- רק ה-hash נשמר. הטוקן עצמו קיים אך ורק בקישור שבידי המשתמש.
  token_hash text not null unique,
  label text,
  -- null = כל הקבוצות
  group_id uuid references public.groups(id) on delete cascade,
  content public.share_content not null default 'all',
  can_edit boolean not null default false,
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  last_used_at timestamptz
);

create index share_links_owner_idx on public.share_links (owner_id);

create table public.account_transfers (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null references auth.users(id) on delete cascade,
  to_user uuid not null references auth.users(id) on delete cascade,
  status public.transfer_status not null default 'pending',
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  constraint account_transfers_not_self check (from_user <> to_user)
);

create unique index account_transfers_one_pending_idx
  on public.account_transfers (from_user)
  where status = 'pending';

create index account_transfers_to_user_idx on public.account_transfers (to_user);

-- ═════════════════════════ חברות אוטומטית בקבוצות ═════════════════════════

-- מליאה כוללת את כולם; מזכירות כוללת כל מי שיש לו תפקיד.
-- הפונקציה מיישבת את המצב בפועל מול הכללים, ואפשר להריץ אותה שוב בכל רגע.
create or replace function public.sync_auto_memberships(p_owner uuid, p_person uuid default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  -- שיוכים שצריכים להתקיים
  insert into public.group_members (group_id, person_id, owner_id, auto)
  select g.id, p.id, p_owner, true
  from public.groups g
  join public.people p
    on p.owner_id = g.owner_id
   and p.deleted_at is null
  where g.owner_id = p_owner
    and g.deleted_at is null
    and g.auto_rule is not null
    and (p_person is null or p.id = p_person)
    and (
      g.auto_rule = 'all'
      or exists (
        select 1 from public.person_roles r
        where r.person_id = p.id and r.deleted_at is null
      )
    )
  on conflict (group_id, person_id) do update
    set deleted_at = null,
        auto = true,
        updated_at = now(),
        client_updated_at = now();

  -- שיוכים אוטומטיים שכבר אינם נכונים
  update public.group_members m
  set deleted_at = now(),
      updated_at = now(),
      client_updated_at = now()
  from public.groups g
  where m.group_id = g.id
    and m.owner_id = p_owner
    and m.deleted_at is null
    and g.auto_rule is not null
    and (p_person is null or m.person_id = p_person)
    and not exists (
      select 1
      from public.people p
      where p.id = m.person_id
        and p.deleted_at is null
        and (
          g.auto_rule = 'all'
          or exists (
            select 1 from public.person_roles r
            where r.person_id = p.id and r.deleted_at is null
          )
        )
    );
end;
$fn$;

create or replace function public.trg_sync_memberships_for_person()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_person uuid := coalesce(new.person_id, old.person_id);
  v_owner uuid := coalesce(new.owner_id, old.owner_id);
begin
  perform public.sync_auto_memberships(v_owner, v_person);
  return null;
end;
$fn$;

create or replace function public.trg_sync_memberships_for_people_row()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  perform public.sync_auto_memberships(coalesce(new.owner_id, old.owner_id), coalesce(new.id, old.id));
  return null;
end;
$fn$;

create or replace function public.trg_sync_memberships_for_owner()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  perform public.sync_auto_memberships(coalesce(new.owner_id, old.owner_id));
  return null;
end;
$fn$;

create trigger people_sync_memberships
  after insert or update of deleted_at on public.people
  for each row execute function public.trg_sync_memberships_for_people_row();

create trigger person_roles_sync_memberships
  after insert or update or delete on public.person_roles
  for each row execute function public.trg_sync_memberships_for_person();

create trigger groups_sync_memberships
  after insert or update of auto_rule, deleted_at on public.groups
  for each row execute function public.trg_sync_memberships_for_owner();

-- ═════════════════════════ משתמש חדש ═════════════════════════

-- כל משתמש חדש מקבל פרופיל, הגדרות וחמש הקבוצות הקבועות. בלי שום אדם ובלי נתוני דוגמה.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.settings (owner_id)
  values (new.id)
  on conflict (owner_id) do nothing;

  insert into public.groups (owner_id, system_key, name, auto_rule, sort_order)
  values
    (new.id, 'plenum', 'מליאה', 'all', 0),
    (new.id, 'secretariat', 'מזכירות', 'officers', 1),
    (new.id, 'ethics', 'אתיקה משפטית', null, 2),
    (new.id, 'youth', 'נו"ק', null, 3),
    (new.id, 'spokesperson', 'דוברות', null, 4)
  on conflict do nothing;

  return new;
end;
$fn$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ═════════════════════════ חותמות זמן ═════════════════════════

do $do$
declare
  t text;
begin
  foreach t in array array[
    'settings', 'people', 'person_roles', 'groups', 'group_members',
    'meetings', 'attendance', 'drafts', 'draft_attendance',
    'policy_rules', 'policy_alerts_handled', 'checklists', 'checklist_items'
  ]
  loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.skip_stale_update()',
      t || '_skip_stale', t
    );
  end loop;
end
$do$;

create trigger profiles_touch
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- ═════════════════════════ RLS ═════════════════════════
--
-- הכלל: RLS דלוק על כל טבלה, ואין שום מדיניות למשתמש אנונימי.
-- גישה דרך קישור שיתוף תתבצע בהמשך רק דרך פונקציות security definer
-- שבודקות את הטוקן, ולא דרך גישה ישירה לטבלאות.

do $do$
declare
  t text;
begin
  foreach t in array array[
    'settings', 'people', 'person_roles', 'groups', 'group_members',
    'meetings', 'attendance', 'drafts', 'draft_attendance',
    'policy_rules', 'policy_alerts_handled', 'checklists', 'checklist_items',
    'import_batches'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);

    execute format(
      'create policy %I on public.%I for select to authenticated using (public.has_account_access(owner_id))',
      t || '_select', t
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (public.has_account_write(owner_id))',
      t || '_insert', t
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (public.has_account_write(owner_id)) with check (public.has_account_write(owner_id))',
      t || '_update', t
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (public.has_account_write(owner_id))',
      t || '_delete', t
    );

    -- הרשאה מפורשת, כדי שהסכימה לא תהיה תלויה בהגדרות ברירת המחדל של הפרויקט.
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end
$do$;

-- קישורי שיתוף הם מתן גישה, ולכן רק הבעלים מנהל אותם — גם לא שותף עם הרשאת עריכה.
alter table public.share_links enable row level security;

create policy share_links_owner_all on public.share_links
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- פרופילים: שלך, ושל מי שיש בינך לבינו שיתוף או בקשת העברה.
alter table public.profiles enable row level security;

create policy profiles_select on public.profiles
  for select to authenticated
  using (
    id = (select auth.uid())
    or exists (
      select 1 from public.account_shares s
      where (s.owner_id = profiles.id and s.grantee_id = (select auth.uid()))
         or (s.grantee_id = profiles.id and s.owner_id = (select auth.uid()))
    )
    or exists (
      select 1 from public.account_transfers tr
      where (tr.from_user = profiles.id and tr.to_user = (select auth.uid()))
         or (tr.to_user = profiles.id and tr.from_user = (select auth.uid()))
    )
  );

create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- שיתופים: הבעלים מנהל; המשותף רואה, ויכול להסיר את עצמו.
alter table public.account_shares enable row level security;

create policy account_shares_select on public.account_shares
  for select to authenticated
  using (owner_id = (select auth.uid()) or grantee_id = (select auth.uid()));

create policy account_shares_insert on public.account_shares
  for insert to authenticated
  with check (owner_id = (select auth.uid()));

create policy account_shares_update on public.account_shares
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy account_shares_delete on public.account_shares
  for delete to authenticated
  using (owner_id = (select auth.uid()) or grantee_id = (select auth.uid()));

-- העברת חשבון: מתבצעת רק אחרי שהמקבל אישר.
alter table public.account_transfers enable row level security;

create policy account_transfers_select on public.account_transfers
  for select to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()));

create policy account_transfers_insert on public.account_transfers
  for insert to authenticated
  with check (from_user = (select auth.uid()));

create policy account_transfers_update on public.account_transfers
  for update to authenticated
  using (from_user = (select auth.uid()) or to_user = (select auth.uid()))
  with check (from_user = (select auth.uid()) or to_user = (select auth.uid()));

-- ═════════════════════════ הרשאות ═════════════════════════

grant usage on schema public to authenticated, anon;

-- הטבלאות הנותרות, שאינן בלולאה הגנרית
do $do$
declare
  t text;
begin
  foreach t in array array['profiles', 'account_shares', 'account_transfers', 'share_links']
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end
$do$;

-- למשתמש אנונימי אין שום גישה ישירה לטבלאות, גם לא דרך ה-API.
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;

-- פונקציות העזר אינן אמורות להיקרא ישירות מהלקוח.
revoke all on function public.sync_auto_memberships(uuid, uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;


-- ═══ 20261130200000_realtime.sql ═══

-- סנכרון בזמן אמת בין המכשירים.
-- Supabase משדר שינויים רק מטבלאות שנוספו לפרסום הזה, וה-RLS ממשיך לחול:
-- כל מכשיר מקבל אך ורק שינויים בשורות שמותר לו לראות.

do $do$
declare
  t text;
begin
  foreach t in array array[
    'settings', 'people', 'person_roles', 'groups', 'group_members',
    'meetings', 'attendance', 'drafts', 'draft_attendance',
    'policy_rules', 'policy_alerts_handled', 'checklists', 'checklist_items'
  ]
  loop
    -- מחיקה היא רכה בכל הטבלאות האלה, ולכן די בשידור של insert ו-update.
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$do$;

insert into public.schema_migrations (version)
values
  ('20261130120000_core_schema.sql'),
  ('20261130200000_realtime.sql');

select 'הסכימה הוחלה בהצלחה. אפשר לחזור לאפליקציה.' as "תוצאה";
