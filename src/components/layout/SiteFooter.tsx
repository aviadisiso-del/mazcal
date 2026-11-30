import { useState } from "react";

import { cn } from "@/lib/cn";

/**
 * חתימת האפליקציה. תמונת החתימה נטענת מ-public/signature.png,
 * ואם הקובץ עוד לא הוכנס — היא פשוט לא מוצגת, בלי אייקון שבור.
 */
export function SiteFooter({ className }: { className?: string }) {
  const [signatureFailed, setSignatureFailed] = useState(false);

  return (
    <footer
      className={cn(
        "flex flex-col items-center gap-1.5 border-t border-separator px-4 py-6 text-center",
        "text-xs text-content-3",
        className,
      )}
    >
      <p className="font-medium text-content-2">אביעד סיסו | כפר יונה</p>

      {!signatureFailed && (
        <img
          src="/signature.png"
          alt="חתימה של אביעד סיסו"
          className="h-10 w-auto opacity-80 dark:opacity-90 dark:invert"
          loading="lazy"
          onError={() => setSignatureFailed(true)}
        />
      )}

      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
        <a
          href="/copyright.pdf"
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent hover:underline"
        >
          מסמך זכויות יוצרים
        </a>
        <span aria-hidden>·</span>
        <span>© כל הזכויות שמורות לאביעד סיסו</span>
      </p>
    </footer>
  );
}
