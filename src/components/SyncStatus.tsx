import { useEffect, useState } from "react";
import { Cloud, CloudOff } from "lucide-react";

import { cn } from "@/lib/cn";

/** עוקב אחרי חיבור הרשת של הדפדפן. */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  return online;
}

/**
 * מחוון מצב הסנכרון. בשלב הזה הוא מציג את מצב הרשת בלבד;
 * מספר השינויים הממתינים יתחבר אליו יחד עם תור הכתיבות.
 */
export function SyncStatus({ className }: { className?: string }) {
  const online = useOnlineStatus();

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        online ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      {online ? <Cloud size={14} aria-hidden /> : <CloudOff size={14} aria-hidden />}
      {online ? "מסונכרן" : "לא מחובר — יסונכרן אחר כך"}
    </span>
  );
}
