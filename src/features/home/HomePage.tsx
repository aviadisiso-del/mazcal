import { Link } from "react-router";
import { BellOff, ChevronLeft, Clock, Plus, UserCheck } from "lucide-react";

import { SYSTEM_GROUPS } from "@/domain/groups";
import { Button } from "@/components/ui/Button";
import { Card, CardTitle } from "@/components/ui/Card";
import { EmptyState, Page } from "@/components/ui/Page";

export function HomePage() {
  return (
    <Page
      title="בית"
      description="סקירה מהירה של המועצה"
      actions={
        <Button size="md" type="button">
          <Plus size={18} aria-hidden />
          ישיבה חדשה
        </Button>
      }
    >
      <section className="flex flex-col gap-3">
        <CardTitle>הקבוצות</CardTitle>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEM_GROUPS.map((group) => (
            <li key={group.key}>
              <Link
                to={`/attendance/${group.key}`}
                className="flex items-center justify-between gap-3 rounded-card border border-separator bg-surface px-4 py-3.5 shadow-card transition-colors duration-150 hover:bg-surface-2"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{group.name}</span>
                  <span className="block text-xs text-content-3">
                    {group.autoRule === "all"
                      ? "כולל את כולם אוטומטית"
                      : group.autoRule === "officers"
                        ? "כולל כל בעלי התפקידים"
                        : "שיוך ידני"}
                  </span>
                </span>
                <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <CardTitle>הישיבה האחרונה</CardTitle>
          <EmptyState
            icon={Clock}
            title="עוד לא נשמרה ישיבה"
            description="אחרי השמירה הראשונה, הישיבה האחרונה תופיע כאן."
            className="border-0 px-0 py-6"
          />
        </Card>

        <Card className="flex flex-col gap-3">
          <CardTitle>מי עוד לא סומן</CardTitle>
          <EmptyState
            icon={UserCheck}
            title="אין ישיבה פעילה"
            description="פתח ישיבה חדשה, ומי שעוד לא סומן יופיע כאן."
            className="border-0 px-0 py-6"
          />
        </Card>
      </div>

      <Card className="flex flex-col gap-3">
        <CardTitle>התראות תקנון</CardTitle>
        <EmptyState
          icon={BellOff}
          title="אין התראות"
          description="ההתראות מתבססות על סעיפי התקנון ועל היסטוריית הנוכחות."
          className="border-0 px-0 py-6"
        />
      </Card>
    </Page>
  );
}
