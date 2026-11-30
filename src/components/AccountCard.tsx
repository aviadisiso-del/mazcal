import { LogOut, UserRound } from "lucide-react";

import { cn } from "@/lib/cn";
import { useAuth } from "@/lib/auth";

/** מי מחובר, וכפתור יציאה. */
export function AccountCard({ className }: { className?: string }) {
  const { user, signOut } = useAuth();
  if (!user) return null;

  const name =
    (user.user_metadata?.["full_name"] as string | undefined) ??
    (user.user_metadata?.["name"] as string | undefined) ??
    null;
  const avatar = user.user_metadata?.["avatar_url"] as string | undefined;

  return (
    <div className={cn("flex w-full items-center gap-2.5", className)}>
      {avatar ? (
        <img
          src={avatar}
          alt=""
          referrerPolicy="no-referrer"
          className="size-8 shrink-0 rounded-full object-cover"
        />
      ) : (
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-content-2">
          <UserRound size={17} aria-hidden />
        </span>
      )}

      <span className="min-w-0 flex-1">
        {name && (
          <span className="block truncate text-sm font-medium">
            <bdi>{name}</bdi>
          </span>
        )}
        <span className="ltr block truncate text-xs text-content-3">{user.email}</span>
      </span>

      <button
        type="button"
        onClick={() => void signOut()}
        aria-label="יציאה מהחשבון"
        title="יציאה מהחשבון"
        className="grid size-9 shrink-0 place-items-center rounded-full text-content-3 transition-colors duration-150 hover:bg-surface-2 hover:text-danger"
      >
        <LogOut size={17} aria-hidden />
      </button>
    </div>
  );
}
