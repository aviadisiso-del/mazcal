import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/cn";

interface ToastAction {
  label: string;
  onClick: () => void;
}

interface ToastOptions {
  message: string;
  tone?: "neutral" | "success" | "danger";
  /** כפתור אחד, בדרך כלל "ביטול" */
  action?: ToastAction;
  durationMs?: number;
}

interface ToastEntry extends ToastOptions {
  id: number;
}

type ShowToast = (options: ToastOptions) => void;

const ToastContext = createContext<ShowToast | null>(null);

let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback<ShowToast>(
    (options) => {
      const id = nextId++;
      setToasts((current) => [...current.slice(-2), { ...options, id }]);
      window.setTimeout(() => dismiss(id), options.durationMs ?? 5000);
    },
    [dismiss],
  );

  const value = useMemo(() => show, [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6"
        role="region"
        aria-label="הודעות"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-full px-4 py-2.5",
              "border border-separator shadow-card motion-safe:animate-[mazcal-rise_180ms_ease-out]",
              toast.tone === "danger"
                ? "bg-danger-soft text-danger"
                : toast.tone === "success"
                  ? "bg-success-soft text-success"
                  : "bg-bg-elevated text-content",
            )}
          >
            <span className="min-w-0 flex-1 truncate text-sm">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onClick();
                  dismiss(toast.id);
                }}
                className="shrink-0 rounded-full px-2.5 py-1 text-sm font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
              >
                {toast.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ShowToast {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast חייב לשבת בתוך ToastProvider");
  return context;
}
