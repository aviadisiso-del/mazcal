-- מוסיף ערך "לא בטוח/ה" לסטטוס הנוכחות
alter type public.attendance_status add value if not exists 'uncertain';
