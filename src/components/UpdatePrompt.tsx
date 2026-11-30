import { useRegisterSW } from "virtual:pwa-register/react";

/**
 * כשיש גרסה חדשה של האפליקציה, מציג הודעה ומחכה לאישור שלך.
 * בלי רענון פתאומי באמצע סימון נוכחות.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-card border border-separator bg-bg-elevated px-4 py-3 shadow-card md:inset-x-auto md:end-6 md:bottom-6"
    >
      <p className="flex-1 text-sm">יש גרסה חדשה של האפליקציה.</p>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="rounded-full bg-accent px-3.5 py-1.5 text-sm font-medium text-on-accent transition-colors duration-150 hover:bg-accent-hover"
      >
        עדכן
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        className="rounded-full px-2 py-1.5 text-sm text-content-3 transition-colors duration-150 hover:text-content"
      >
        אחר כך
      </button>
    </div>
  );
}
