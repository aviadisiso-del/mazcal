import { Link } from "react-router";
import { ChevronLeft } from "lucide-react";

import { SECONDARY_NAV } from "@/app/navigation";
import { AccountCard } from "@/components/AccountCard";
import { Card } from "@/components/ui/Card";
import { Page } from "@/components/ui/Page";

/** בטלפון הניווט התחתון מכיל חמישה פריטים; שאר המסכים נמצאים כאן. */
export function MorePage() {
  return (
    <Page title="עוד">
      <Card>
        <AccountCard />
      </Card>
      <ul className="overflow-hidden rounded-card border border-separator bg-surface shadow-card">
        {SECONDARY_NAV.map((item, index) => {
          const Icon = item.icon;
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                className={`flex min-h-14 items-center gap-3 px-4 transition-colors duration-150 hover:bg-surface-2 ${
                  index > 0 ? "border-t border-separator" : ""
                }`}
              >
                <Icon size={20} className="shrink-0 text-content-2" aria-hidden />
                <span className="flex-1 font-medium">{item.label}</span>
                <ChevronLeft size={18} className="shrink-0 text-content-3" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
