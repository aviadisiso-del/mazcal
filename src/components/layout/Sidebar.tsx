import { DESKTOP_NAV } from "@/app/navigation";
import { AccountCard } from "@/components/AccountCard";
import { SyncStatus } from "@/components/SyncStatus";
import { ThemeToggle } from "@/components/ThemeToggle";

import { NavLinkItem } from "./NavLinkItem";

export function Sidebar() {
  return (
    <aside
      aria-label="ניווט ראשי"
      className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e border-separator bg-bg-elevated md:flex"
    >
      <div className="flex items-center gap-2.5 px-5 pt-6 pb-4">
        <span
          className="grid size-10 place-items-center rounded-[0.75rem] bg-accent text-[1.05rem] font-extrabold text-on-accent shadow-sm"
          aria-hidden
        >
          מ
        </span>
        <div className="min-w-0">
          <p className="truncate text-[0.95rem] font-bold tracking-tight">מזכ&quot;ל</p>
          <p className="truncate text-xs text-content-3">ניהול מועצת נוער</p>
        </div>
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-4">
        <ul className="flex flex-col gap-0.5">
          {DESKTOP_NAV.map((item) => (
            <li key={item.to}>
              <NavLinkItem item={item} variant="sidebar" />
            </li>
          ))}
        </ul>
      </nav>

      <div className="flex flex-col items-start gap-3 border-t border-separator px-4 py-4">
        <AccountCard />
        <SyncStatus />
        <ThemeToggle />
      </div>
    </aside>
  );
}
