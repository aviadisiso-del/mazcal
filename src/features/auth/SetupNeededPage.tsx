import { KeyRound } from "lucide-react";

/** מוצג כשאין פרטי חיבור ל-Supabase, כדי שלא תיראה שגיאה סתומה. */
export function SetupNeededPage() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-bg px-5 text-content">
      <div className="w-full max-w-md rounded-card border border-separator bg-surface p-6 shadow-card">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-full bg-warning-soft text-warning">
            <KeyRound size={20} aria-hidden />
          </span>
          <h1 className="text-lg font-semibold">חסרים פרטי החיבור למסד הנתונים</h1>
        </div>
        <p className="mt-3 text-sm text-content-2">
          צריך למלא בקובץ <code className="ltr rounded bg-surface-2 px-1 py-0.5">.env.local</code>{" "}
          את שני הערכים האלה, ואז להפעיל מחדש את שרת הפיתוח:
        </p>
        <ul className="mt-3 flex flex-col gap-1.5 text-sm">
          <li className="ltr rounded-field bg-surface-2 px-3 py-2 font-mono text-xs">
            VITE_SUPABASE_URL
          </li>
          <li className="ltr rounded-field bg-surface-2 px-3 py-2 font-mono text-xs">
            VITE_SUPABASE_ANON_KEY
          </li>
        </ul>
        <p className="mt-3 text-sm text-content-3">
          את שניהם מוצאים ב-Supabase, במסך Project Settings.
        </p>
      </div>
    </div>
  );
}
