import { NavLink } from "react-router";

import type { NavItem } from "@/app/navigation";
import { cn } from "@/lib/cn";

interface NavLinkItemProps {
  item: NavItem;
  variant: "sidebar" | "bottom";
}

export function NavLinkItem({ item, variant }: NavLinkItemProps) {
  const Icon = item.icon;

  if (variant === "bottom") {
    return (
      <NavLink
        to={item.to}
        end={item.end}
        className={({ isActive }) =>
          cn(
            // יעד נגיעה גדול: 56px לפחות, בהישג אגודל
            "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5",
            "text-[0.6875rem] font-medium transition-colors duration-150",
            isActive ? "text-accent" : "text-content-3 active:text-content-2",
          )
        }
      >
        {({ isActive }) => (
          <>
            <span className={cn("transition-transform duration-150", isActive && "scale-110")}>
              <Icon size={23} strokeWidth={isActive ? 2.4 : 1.9} aria-hidden />
            </span>
            <span>{item.label}</span>
          </>
        )}
      </NavLink>
    );
  }

  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-field px-3 py-2.5 text-start text-sm font-medium",
          "transition-colors duration-150",
          isActive
            ? "bg-accent-soft text-accent"
            : "text-content-2 hover:bg-surface-2 hover:text-content",
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon size={19} strokeWidth={isActive ? 2.3 : 1.9} aria-hidden />
          <span>{item.label}</span>
        </>
      )}
    </NavLink>
  );
}
