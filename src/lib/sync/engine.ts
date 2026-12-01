import type { RealtimeChannel } from "@supabase/supabase-js";

import { db, tableOf, type OutboxEntry, type OutboxTable } from "@/lib/db/local";
import { SYNCED_TABLE_NAMES, onConflictOf, type SyncedTableName } from "@/lib/db/tables";
import { getSupabase } from "@/lib/supabase/client";

/** טבלאות שמועלות בלבד: אין להן עמודת updated_at ולכן לא מתמשכות חזרה. */
const UPLOAD_ONLY_CONFLICT: Partial<Record<OutboxTable, string>> = { import_batches: "id" };

export type SyncState = "starting" | "idle" | "syncing" | "offline" | "error";

export interface SyncStatus {
  state: SyncState;
  /** כמה שינויים מחכים להעלאה */
  pending: number;
  /** כמה שינויים נכשלו באופן שלא יסתדר מעצמו */
  failed: number;
  lastSyncedAt: number | null;
  error: string | null;
}

const INITIAL: SyncStatus = {
  state: "starting",
  pending: 0,
  failed: 0,
  lastSyncedAt: null,
  error: null,
};

/** כמה ניסיונות העלאה לפני שמכריזים על שינוי כתקוע. */
const MAX_ATTEMPTS = 5;
/** חפיפה בשליפה, כדי ששורות עם אותה חותמת זמן לא ייפלו בין הכיסאות. */
const PULL_OVERLAP_MS = 2000;
const PAGE_SIZE = 1000;

function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const message = (error as { message?: string } | null)?.message ?? "";
  return /fetch|network|timeout|ECONN/i.test(message);
}

class SyncEngine {
  private status: SyncStatus = INITIAL;
  private listeners = new Set<() => void>();
  private ownerId: string | null = null;
  private channel: RealtimeChannel | null = null;
  private flushing = false;
  private flushQueued = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;

  // ───────── מנוי לשינויי מצב ─────────

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getStatus = (): SyncStatus => this.status;

  private setStatus(patch: Partial<SyncStatus>): void {
    const next = { ...this.status, ...patch };
    if (
      next.state === this.status.state &&
      next.pending === this.status.pending &&
      next.failed === this.status.failed &&
      next.lastSyncedAt === this.status.lastSyncedAt &&
      next.error === this.status.error
    ) {
      return;
    }
    this.status = next;
    for (const listener of this.listeners) listener();
  }

  private async refreshCounts(): Promise<void> {
    const entries = await db.outbox.toArray();
    this.setStatus({
      pending: entries.filter((entry) => entry.attempts < MAX_ATTEMPTS).length,
      failed: entries.filter((entry) => entry.attempts >= MAX_ATTEMPTS).length,
    });
  }

  // ───────── מחזור חיים ─────────

  async start(ownerId: string): Promise<void> {
    if (this.ownerId === ownerId) return;
    // A different user signed in — wipe the previous user's local data first.
    if (this.ownerId !== null) await db.wipe();
    await this.stop();
    this.ownerId = ownerId;
    this.setStatus({ state: "starting", error: null });

    window.addEventListener("online", this.handleOnline);
    window.addEventListener("offline", this.handleOffline);

    await this.refreshCounts();
    this.listenToRealtime(ownerId);
    await this.requeueImportBatches();
    await this.sync();
  }

  /** רשומות הייבוא נשמרו מקומית בלבד, ולכן מיזוגים שלהן נכשלו בשרת. מעלים אותן פעם אחת. */
  private async requeueImportBatches(): Promise<void> {
    const flag = "requeued:import_batches";
    if (await db.meta.get(flag)) return;
    const rows = (await db.import_batches.toArray()) as unknown as Record<string, unknown>[];
    if (rows.length > 0) await this.putPlain("import_batches", rows);
    await db.meta.put({ key: flag, value: "1" });
    await this.retryFailed();
  }

  async stop(): Promise<void> {
    window.removeEventListener("online", this.handleOnline);
    window.removeEventListener("offline", this.handleOffline);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.channel) {
      await getSupabase().removeChannel(this.channel);
      this.channel = null;
    }
    this.ownerId = null;
  }

  /** יציאה מהחשבון: מנתקים ומוחקים את העותק המקומי. */
  async reset(): Promise<void> {
    await this.stop();
    await db.wipe();
    this.status = INITIAL;
    for (const listener of this.listeners) listener();
  }

  private handleOnline = (): void => {
    void this.sync();
  };

  private handleOffline = (): void => {
    this.setStatus({ state: "offline" });
  };

  // ───────── סנכרון מלא ─────────

  async sync(): Promise<void> {
    if (!this.ownerId) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      this.setStatus({ state: "offline" });
      return;
    }

    this.setStatus({ state: "syncing", error: null });
    try {
      await this.flush();
      await this.pullAll();
      await this.refreshCounts();
      this.setStatus({
        state: this.status.failed > 0 ? "error" : "idle",
        lastSyncedAt: Date.now(),
      });
    } catch (error) {
      if (isNetworkError(error)) {
        this.setStatus({ state: "offline" });
        this.scheduleRetry();
      } else {
        this.setStatus({ state: "error", error: (error as Error).message });
        this.scheduleRetry(60_000);
      }
    }
  }

  private scheduleRetry(delay = 15_000): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.sync(), delay);
  }

  // ───────── משיכה מהשרת ─────────

  private async cursorFor(table: SyncedTableName): Promise<string> {
    const entry = await db.meta.get(`cursor:${table}`);
    return entry?.value ?? "1970-01-01T00:00:00.000Z";
  }

  private async setCursor(table: SyncedTableName, value: string): Promise<void> {
    await db.meta.put({ key: `cursor:${table}`, value });
  }

  private async pullAll(): Promise<void> {
    for (const table of SYNCED_TABLE_NAMES) {
      await this.pullTable(table);
    }
  }

  private async pullTable(table: SyncedTableName): Promise<void> {
    const cursor = await this.cursorFor(table);
    const since = new Date(new Date(cursor).getTime() - PULL_OVERLAP_MS).toISOString();
    const supabase = getSupabase();

    let offset = 0;
    let newest = since;

    for (;;) {
      const { data, error } = await supabase
        .from(table)
        .select("*")
        .gte("updated_at", since)
        .order("updated_at", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);

      if (error) throw new Error(`${table}: ${error.message}`);
      const rows = (data ?? []) as unknown as Record<string, unknown>[];
      if (rows.length === 0) break;

      await tableOf(table).bulkPut(rows);
      const last = rows[rows.length - 1]?.["updated_at"];
      if (typeof last === "string" && last > newest) newest = last;

      if (rows.length < PAGE_SIZE) break;
      offset += PAGE_SIZE;
    }

    await this.setCursor(table, newest);
  }

  // ───────── העלאה לשרת ─────────

  private async flush(): Promise<void> {
    if (this.flushing) {
      this.flushQueued = true;
      return;
    }
    this.flushing = true;
    try {
      do {
        this.flushQueued = false;
        await this.drainOutbox();
      } while (this.flushQueued);
    } finally {
      this.flushing = false;
    }
  }

  private async drainOutbox(): Promise<void> {
    const supabase = getSupabase();
    const entries = (await db.outbox.orderBy("seq").toArray()).sort(
      (a, b) => Number(a.table !== "import_batches") - Number(b.table !== "import_batches"),
    );

    for (const entry of entries) {
      if (entry.attempts >= MAX_ATTEMPTS) continue;

      const { data, error } = await supabase
        .from(entry.table)
        .upsert(entry.row as never, {
          onConflict: UPLOAD_ONLY_CONFLICT[entry.table] ?? onConflictOf(entry.table as SyncedTableName),
        })
        .select()
        .maybeSingle();

      if (error) {
        if (isNetworkError(error)) throw error;
        // שגיאה מהשרת לא תתוקן מעצמה בניסיון נוסף, לכן מסמנים מיד ככישלון
        // שמוצג עם ההודעה, ולא מציפים את השרת בבקשות חוזרות.
        await db.outbox.update(entry.seq as number, {
          attempts: MAX_ATTEMPTS,
          lastError: error.message,
        });
        continue;
      }

      // התשובה היא השורה כפי שהיא בשרת אחרי הכתיבה. אם השרת דחה את השינוי
      // מפני שכבר היה שם שינוי חדש יותר, נקבל כאן את החדש יותר ונכתוב אותו
      // מקומית, במקום לדרוס אותו בשקט.
      if (data) await tableOf(entry.table).put(data as unknown as Record<string, unknown>);
      await db.outbox.delete(entry.seq as number);
    }

    await this.refreshCounts();
  }

  // ───────── כתיבה ─────────

  /** כותב מקומית מיד, ומעלה לשרת כשאפשר. */
  async mutate(table: SyncedTableName, row: Record<string, unknown>): Promise<void> {
    await this.mutateMany(table, [row]);
  }

  /** שומר שורות כמו שהן, בלי חותמות זמן, ומעלה לשרת דרך התור. */
  async putPlain(table: OutboxTable, rows: Record<string, unknown>[]): Promise<void> {
    if (rows.length === 0) return;
    await db.transaction("rw", tableOf(table), db.outbox, async () => {
      await tableOf(table).bulkPut(rows);
      await db.outbox.bulkAdd(
        rows.map((row) => ({ table, row, createdAt: Date.now(), attempts: 0 }) satisfies OutboxEntry),
      );
    });
    await this.refreshCounts();
    void this.sync();
  }

  /** כמה שורות בבת אחת. */
  async mutateMany(table: SyncedTableName, rows: Record<string, unknown>[]): Promise<void> {
    if (rows.length === 0) return;
    const now = new Date().toISOString();
    const stamped = rows.map((row) => ({ ...row, updated_at: now, client_updated_at: now }));

    await db.transaction("rw", tableOf(table), db.outbox, async () => {
      await tableOf(table).bulkPut(stamped);
      await db.outbox.bulkAdd(
        stamped.map(
          (row) =>
            ({ table, row, createdAt: Date.now(), attempts: 0 }) satisfies OutboxEntry,
        ),
      );
    });

    await this.refreshCounts();
    void this.sync();
  }

  /** מאפס ניסיונות לכניסות שנכשלו, כדי שינסה שוב לשלוח. */
  async retryFailed(): Promise<void> {
    const entries = await db.outbox.toArray();
    const stuck = entries.filter((entry) => entry.attempts >= MAX_ATTEMPTS);
    for (const entry of stuck) {
      await db.outbox.update(entry.seq as number, { attempts: 0, lastError: undefined });
    }
    await this.refreshCounts();
    void this.sync();
  }

  /** מוחק שינויים תקועים שאי אפשר להעלות, אחרי שהמשתמש אישר. */
  async discardFailed(): Promise<void> {
    const entries = await db.outbox.toArray();
    const stuck = entries
      .filter((entry) => entry.attempts >= MAX_ATTEMPTS)
      .map((entry) => entry.seq as number);
    await db.outbox.bulkDelete(stuck);
    await this.refreshCounts();
    await this.sync();
  }

  async failedEntries(): Promise<OutboxEntry[]> {
    const entries = await db.outbox.toArray();
    return entries.filter((entry) => entry.attempts >= MAX_ATTEMPTS);
  }

  // ───────── זמן אמת ─────────

  private listenToRealtime(ownerId: string): void {
    const channel = getSupabase().channel(`mazcal-${ownerId}`);

    for (const table of SYNCED_TABLE_NAMES) {
      channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table, filter: `owner_id=eq.${ownerId}` },
        (payload) => {
          const row = payload.new as Record<string, unknown> | null;
          if (!row || Object.keys(row).length === 0) return;
          void tableOf(table).put(row);
        },
      );
    }

    channel.subscribe();
    this.channel = channel;
  }
}

export const sync = new SyncEngine();
