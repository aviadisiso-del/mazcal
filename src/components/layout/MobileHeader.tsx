import { SyncStatus } from "@/components/SyncStatus";
import { ThemeToggle } from "@/components/ThemeToggle";

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-bg/85 pt-safe backdrop-blur-xl md:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span
            className="grid size-9 place-items-center rounded-[0.7rem] bg-accent text-[0.95rem] font-extrabold text-on-accent shadow-sm"
            aria-hidden
          >
            מ
          </span>
          <span className="text-[1.0625rem] font-bold tracking-tight">מזכ&quot;ל</span>
        </div>
        <div className="flex items-center gap-2">
          <SyncStatus className="max-[22rem]:hidden" />
          <ThemeToggle compact />
        </div>
      </div>
    </header>
  );
}
