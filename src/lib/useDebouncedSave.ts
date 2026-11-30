import { useCallback, useEffect, useRef } from "react";

/**
 * שומר תוך כדי הקלדה, אבל לא על כל תו: ממתין לשקט של מספר מילישניות,
 * ומבטיח שהשמירה האחרונה תצא גם אם הרכיב נסגר באמצע.
 */
export function useDebouncedSave<T>(
  save: (value: T) => void | Promise<void>,
  delayMs = 500,
): {
  schedule: (value: T) => void;
  flush: () => void;
  cancel: () => void;
} {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<{ value: T } | null>(null);
  const saveRef = useRef(save);

  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const run = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
    const next = pending.current;
    pending.current = null;
    if (next) void saveRef.current(next.value);
  }, []);

  const schedule = useCallback(
    (value: T) => {
      pending.current = { value };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(run, delayMs);
    },
    [delayMs, run],
  );

  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
  }, []);

  // שמירה אחרונה גם כשהרכיב יורד מהמסך
  useEffect(() => run, [run]);

  return { schedule, flush: run, cancel };
}
