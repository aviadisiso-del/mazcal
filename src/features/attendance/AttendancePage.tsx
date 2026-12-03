import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { ChevronLeft } from "lucide-react";

import { Page } from "@/components/ui/Page";
import { useGroup, useGroups } from "@/lib/data/queries";
import { setLastGroupId } from "@/lib/data/lastGroup";

import { AttendanceSheet } from "./AttendanceSheet";

function GroupPicker() {
  const groups = useGroups();

  return (
    <Page title="נוכחות" description="בחר קבוצה כדי לסמן אישורי הגעה">
      <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
        {(groups ?? []).map((group) => (
          <li key={group.id}>
            <Link
              to={`/attendance/${group.system_key ?? group.id}`}
              className="flex min-h-16 items-center gap-3 border-b border-separator px-4 transition-colors duration-150 last:border-b-0 hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{group.name}</span>
                <span className="block text-xs text-content-3">{group.memberCount} אנשים</span>
              </span>
              <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function AttendancePage() {
  const { groupKey } = useParams();
  const group = useGroup(groupKey);

  // רושם את הקבוצה הנוכחית כ"אחרונה שנפתחה" כדי שמסך הבית ידע
  // איזו רשימה להציג.
  useEffect(() => {
    if (group?.id) setLastGroupId(group.id);
  }, [group?.id]);

  if (!groupKey) return <GroupPicker />;
  if (group === undefined) return null;

  return (
    <Page
      title={group.name}
      description="סימון אישורי הגעה"
      actions={
        <Link
          to="/attendance"
          className="press inline-flex min-h-9 items-center gap-1 rounded-full px-3 text-sm font-semibold text-accent hover:bg-accent-soft"
        >
          כל הקבוצות
        </Link>
      }
    >
      <AttendanceSheet group={group} />
    </Page>
  );
}
