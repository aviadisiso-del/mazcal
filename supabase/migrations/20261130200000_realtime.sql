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
