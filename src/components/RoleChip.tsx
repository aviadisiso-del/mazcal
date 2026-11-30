import { cn } from "@/lib/cn";
import { NO_ROLE_LABEL, getRole, type RoleKey } from "@/domain/roles";

interface RoleChipProps {
  role: RoleKey;
  size?: "sm" | "md";
  className?: string;
}

export function RoleChip({ role, size = "sm", className }: RoleChipProps) {
  const info = getRole(role);
  const Icon = info.icon;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
        size === "sm" ? "px-1.5 py-0.5 text-[0.6875rem]" : "px-2.5 py-1 text-xs",
        className,
      )}
      style={{
        color: info.color,
        backgroundColor: `color-mix(in oklab, ${info.color} 15%, transparent)`,
      }}
    >
      <Icon size={size === "sm" ? 11 : 13} aria-hidden />
      {info.label}
    </span>
  );
}

/** התווית שמוצגת למי שאין לו תפקיד. */
export function NoRoleChip({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-surface-2 px-1.5 py-0.5",
        "text-[0.6875rem] font-medium text-content-3",
        className,
      )}
    >
      {NO_ROLE_LABEL}
    </span>
  );
}

/** כפתור בחירה של תפקיד, למסך העריכה. */
export function RoleToggle({
  role,
  selected,
  onToggle,
}: {
  role: RoleKey;
  selected: boolean;
  onToggle: () => void;
}) {
  const info = getRole(role);
  const Icon = info.icon;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={selected}
      onClick={onToggle}
      className={cn(
        "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-medium",
        "transition-colors duration-150",
        selected ? "border-transparent" : "border-separator-strong text-content-2 hover:bg-surface-2",
      )}
      style={
        selected
          ? {
              color: info.color,
              backgroundColor: `color-mix(in oklab, ${info.color} 16%, transparent)`,
            }
          : undefined
      }
    >
      <Icon size={15} aria-hidden />
      {info.label}
    </button>
  );
}
