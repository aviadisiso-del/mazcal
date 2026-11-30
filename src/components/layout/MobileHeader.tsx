import { SyncStatus } from "@/components/SyncStatus";
import { ThemeToggle } from "@/components/ThemeToggle";

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-separator bg-bg/80 pt-safe backdrop-blur-xl md:hidden">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-[0.6rem] bg-accent text-sm font-bold text-on-accent">
            מ
          </span>
          <span className="text-base font-semibold">מזכ&quot;ל</span>
        </div>
        <div className="flex items-center gap-2">
          <SyncStatus className="max-[22rem]:hidden" />
          <ThemeToggle compact />
        </div>
      </div>
    </header>
  );
}
