import { useEffect, useState } from "react";
import { Clock, Link2, Merge, Users } from "lucide-react";
import { Link } from "react-router";

import { Button } from "@/components/ui/Button";
import { Page } from "@/components/ui/Page";
import { useToast } from "@/components/ui/Toast";
import { useSettings } from "@/lib/data/queries";
import { sync } from "@/lib/sync/engine";
import { useAuth } from "@/lib/auth";
import type { LateOverThresholdMode } from "@/lib/supabase/database.types";

export function SettingsPage() {
  const settings = useSettings();
  const { user } = useAuth();
  const toast = useToast();

  const [threshold, setThreshold] = useState<string>("");
  const [mode, setMode] = useState<LateOverThresholdMode>("absence_justified");
  const [showTotals, setShowTotals] = useState(true);

  useEffect(() => {
    if (settings) {
      setThreshold(settings.late_threshold_minutes?.toString() ?? "");
      setMode(settings.late_over_threshold_mode);
      setShowTotals(settings.report_show_totals);
    }
  }, [settings]);

  const handleSave = async () => {
    if (!user || !settings) return;
    const mins = threshold.trim() ? Number(threshold) : null;
    if (mins !== null && (isNaN(mins) || mins < 0)) {
      toast({ message: "ערך לא תקין", tone: "danger" });
      return;
    }

    await sync.mutate("settings", {
      ...settings,
      late_threshold_minutes: mins,
      late_over_threshold_mode: mode,
      report_show_totals: showTotals,
    });
    toast({ message: "ההגדרות נשמרו", tone: "success" });
  };

  return (
    <Page title="הגדרות" description="סף איחור, דוחות ושיתוף">
      <div className="flex flex-col gap-6">
        {/* Late threshold */}
        <section className="rounded-card border border-separator bg-surface p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-2 font-bold">
            <Clock size={18} className="text-accent" />
            סף איחור
          </h3>
          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">מכמה דקות איחור נספר כחיסור?</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  placeholder="ללא סף"
                  className="ltr w-24 rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
                />
                <span className="text-sm text-content-3">דקות (ריק = אין סף)</span>
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">איחור מוצדק מעל הסף</span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as LateOverThresholdMode)}
                className="rounded-field border border-separator-strong bg-bg-elevated px-3 py-2 text-sm"
              >
                <option value="absence_justified">נספר כחיסור מוצדק</option>
                <option value="late_justified">נשאר איחור מוצדק</option>
              </select>
            </label>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showTotals}
                onChange={(e) => setShowTotals(e.target.checked)}
                className="rounded"
              />
              <span className="text-sm">הצג סיכומים בדוח הנוכחות</span>
            </label>

            <Button size="sm" onClick={() => void handleSave()}>
              שמור הגדרות
            </Button>
          </div>
        </section>

        {/* Share links placeholder */}
        <section className="rounded-card border border-separator bg-surface p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-2 font-bold">
            <Link2 size={18} className="text-accent" />
            קישורי שיתוף
          </h3>
          <p className="text-sm text-content-3">
            קישורים מאובטחים לצפייה בנוכחות. כל קישור מוגבל לקבוצה ולתוקף שהגדרת,
            והגישה נפסקת ברגע שפג התוקף.
          </p>
          <p className="mt-2 text-sm text-content-3">
            יתווסף בגרסה הבאה עם security-definer RPCs.
          </p>
        </section>

        {/* Tools */}
        <section className="rounded-card border border-separator bg-surface p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-2 font-bold">
            <Merge size={18} className="text-accent" />
            כלים
          </h3>
          <Link
            to="/merge-people"
            className="flex min-h-10 items-center gap-2 rounded-card border border-separator bg-surface-2 px-3 py-2 text-sm font-medium hover:bg-surface-3 transition-colors"
          >
            <Merge size={16} className="text-content-2" />
            מיזוג אנשים כפולים
          </Link>
        </section>

        {/* Account info */}
        <section className="rounded-card border border-separator bg-surface p-4 shadow-card">
          <h3 className="mb-3 flex items-center gap-2 font-bold">
            <Users size={18} className="text-accent" />
            חשבון
          </h3>
          <div className="text-sm text-content-2 space-y-1">
            <p>
              <span className="font-medium">משתמש:</span>{" "}
              <span dir="ltr">{user?.email ?? "—"}</span>
            </p>
            <p>
              <span className="font-medium">מזהה:</span>{" "}
              <span dir="ltr" className="text-xs text-content-3">{user?.id ?? "—"}</span>
            </p>
          </div>
        </section>
      </div>
    </Page>
  );
}
