import { Monitor, Moon, Sun } from "lucide-react";

import { cn } from "@/lib/cn";
import { useTheme, type ThemePreference } from "@/lib/theme";

const OPTIONS: ReadonlyArray<{ value: ThemePreference; label: string; icon: typeof Sun }> = [
  { value: "light", label: "בהיר", icon: Sun },
  { value: "dark", label: "כהה", icon: Moon },
  { value: "system", label: "לפי המערכת", icon: Monitor },
];

/** מחליף בין בהיר, כהה ולפי המערכת. */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="radiogroup"
      aria-label="מצב תצוגה"
      className="inline-flex items-center gap-0.5 rounded-full bg-surface-2 p-0.5"
    >
      {OPTIONS.map(({ value, label, icon: Icon }) => {
        const active = preference === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            title={label}
            onClick={() => setPreference(value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-full transition-colors duration-150",
              compact ? "size-8" : "h-8 px-3",
              active
                ? "bg-bg-elevated text-content shadow-sm"
                : "text-content-3 hover:text-content-2",
            )}
          >
            <Icon size={16} aria-hidden />
            {!compact && <span className="text-xs font-medium">{label}</span>}
          </button>
        );
      })}
    </div>
  );
}
