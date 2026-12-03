import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-card border border-separator bg-bg-elevated p-4 shadow-card md:p-5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <h2
      className={cn(
        "text-[1.0625rem] font-bold leading-tight tracking-tight text-content",
        className,
      )}
    >
      {children}
    </h2>
  );
}
