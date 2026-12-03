import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  /** במחשב תיבה במרכז; בטלפון תמיד יריעה שנפתחת מלמטה. */
  className?: string;
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: ModalProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-[var(--overlay)] motion-safe:animate-[mazcal-fade-in_200ms_ease-out]"
          style={{ backdropFilter: `blur(var(--blur-scrim))` }}
        />
        <Dialog.Content
          dir="rtl"
          className={cn(
            "fixed z-50 flex flex-col bg-bg-elevated text-content shadow-card",
            // טלפון: יריעה מלמטה, עם מקום לאצבע ו-grabber
            "inset-x-0 bottom-0 max-h-[88dvh] rounded-t-[1.5rem] pb-safe",
            "motion-safe:animate-[mazcal-sheet-in_260ms_cubic-bezier(0.32,0.72,0,1)]",
            // מחשב: תיבה במרכז
            "md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[min(32rem,calc(100vw-3rem))]",
            "md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-card",
            "md:motion-safe:animate-[mazcal-dialog-in_200ms_cubic-bezier(0.32,0.72,0,1)]",
            className,
          )}
        >
          {/* grabber — רק בטלפון, רמז ויזואלי שהגיליון ניתן לגרירה */}
          <div
            aria-hidden
            className="mx-auto mt-2 h-1 w-9 shrink-0 rounded-full bg-separator-strong md:hidden"
          />

          <div className="flex items-start justify-between gap-3 border-b border-separator px-5 pt-4 pb-3.5 md:pt-5">
            <div className="min-w-0">
              <Dialog.Title className="type-title-2">{title}</Dialog.Title>
              {description && (
                <Dialog.Description className="mt-0.5 type-footnote text-content-2">
                  {description}
                </Dialog.Description>
              )}
            </div>
            <Dialog.Close
              aria-label="סגירה"
              className="press -me-1.5 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-content-3 hover:bg-surface-2 hover:text-content"
            >
              <X size={18} aria-hidden />
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>

          {footer && (
            <div className="flex flex-wrap justify-end gap-2 border-t border-separator px-5 py-3.5">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
