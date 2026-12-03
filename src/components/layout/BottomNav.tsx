import { PRIMARY_NAV } from "@/app/navigation";

import { NavLinkItem } from "./NavLinkItem";

export function BottomNav() {
  return (
    <nav
      aria-label="ניווט ראשי"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-separator bg-bg-elevated/80 pb-safe md:hidden"
      style={{ backdropFilter: `blur(var(--blur-chrome)) saturate(180%)` }}
    >
      <ul className="flex items-stretch gap-0.5 px-1.5 pt-1">
        {PRIMARY_NAV.map((item) => (
          <li key={item.to} className="flex flex-1">
            <NavLinkItem item={item} variant="bottom" />
          </li>
        ))}
      </ul>
    </nav>
  );
}
