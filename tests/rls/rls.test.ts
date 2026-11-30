// @vitest-environment node
/**
 * בדיקות הרשאות מול מסד הנתונים האמיתי.
 *
 * כל שאילתה רצה בזהות של משתמש, בדיוק כמו פנייה דרך ה-API, ולכן מה
 * שנבדק כאן הוא ה-RLS עצמו ולא שכבת האפליקציה.
 *
 * הבדיקות יוצרות משתמשי בדיקה זמניים ומוחקות אותם בסוף. בלי
 * SUPABASE_DB_URL ב-.env.local הן מדולגות.
 */
import type pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  asUser,
  cleanupStaleTestUsers,
  cleanupTestUsers,
  createClient,
  createTestUser,
  expectDenied,
  hasDb,
} from "./helpers";

describe.skipIf(!hasDb)("הרשאות מסד הנתונים", () => {
  let db: pg.Client;
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    db = createClient();
    await db.connect();
    await cleanupStaleTestUsers(db);
    alice = await createTestUser(db, "alice");
    bob = await createTestUser(db, "bob");
  }, 60_000);

  afterAll(async () => {
    if (db) {
      await cleanupTestUsers(db);
      await db.end();
    }
  });

  describe("הקמת משתמש חדש", () => {
    it("כל משתמש מקבל בדיוק את חמש הקבוצות הקבועות, בלי אנשים ובלי נתוני דוגמה", async () => {
      const groups = await asUser(db, alice, (c) =>
        c.query("select system_key, name, auto_rule from public.groups order by sort_order"),
      );
      expect(groups.rows.map((r) => r.name)).toEqual([
        "מליאה",
        "מזכירות",
        "אתיקה משפטית",
        'נו"ק',
        "דוברות",
      ]);
      expect(groups.rows.map((r) => r.auto_rule)).toEqual(["all", "officers", null, null, null]);

      const people = await asUser(db, alice, (c) => c.query("select count(*)::int as n from public.people"));
      expect(people.rows[0].n).toBe(0);
    });

    it("נוצרות הגדרות ברירת מחדל: בלי סף איחור ובלי שראה את המדריך", async () => {
      const settings = await asUser(db, alice, (c) =>
        c.query("select late_threshold_minutes, guide_seen, report_show_totals from public.settings"),
      );
      expect(settings.rows).toHaveLength(1);
      expect(settings.rows[0].late_threshold_minutes).toBeNull();
      expect(settings.rows[0].guide_seen).toBe(false);
      expect(settings.rows[0].report_show_totals).toBe(true);
    });
  });

  describe("בידוד בין משתמשים", () => {
    it("משתמש אחד לא רואה את הקבוצות של האחר", async () => {
      const aliceGroups = await asUser(db, alice, (c) =>
        c.query("select id from public.groups"),
      );
      const bobGroups = await asUser(db, bob, (c) => c.query("select id from public.groups"));

      const aliceIds = new Set(aliceGroups.rows.map((r) => r.id));
      expect(bobGroups.rows.every((r) => !aliceIds.has(r.id))).toBe(true);
    });

    it("משתמש לא יכול ליצור רשומה בשם מישהו אחר", async () => {
      const code = await expectDenied(() =>
        asUser(db, bob, (c) =>
          c.query("insert into public.people (owner_id, name) values ($1, $2)", [alice, "מושתל"]),
        ),
      );
      expect(code).toBe("42501");
    });

    it("משתמש לא יכול להעניק לעצמו גישה לחשבון של אחר", async () => {
      const code = await expectDenied(() =>
        asUser(db, bob, (c) =>
          c.query(
            "insert into public.account_shares (owner_id, grantee_id, can_edit) values ($1, $2, true)",
            [alice, bob],
          ),
        ),
      );
      expect(code).toBe("42501");
    });
  });

  describe("משתמש אנונימי", () => {
    it("לא רואה שום טבלה, גם בפנייה ישירה", async () => {
      await asUser(db, alice, (c) =>
        c.query("insert into public.people (owner_id, name) values ($1, $2)", [alice, "נציג א"]),
      );

      for (const table of ["people", "groups", "meetings", "attendance", "settings", "checklists"]) {
        const code = await expectDenied(() =>
          asUser(db, null, (c) => c.query(`select * from public.${table}`)),
        );
        // או שאין הרשאה לטבלה, או ש-RLS חוסם — בשני המקרים אין גישה.
        expect(["42501", "unknown"]).toContain(code);
      }
    });

    it("לא יכול לכתוב כלום", async () => {
      const code = await expectDenied(() =>
        asUser(db, null, (c) =>
          c.query("insert into public.people (owner_id, name) values ($1, $2)", [alice, "אנונימי"]),
        ),
      );
      expect(code).toBe("42501");
    });
  });

  describe("שיתוף חשבון", () => {
    it("שיתוף לצפייה מאפשר לקרוא אבל לא לשנות", async () => {
      await asUser(db, alice, (c) =>
        c.query(
          "insert into public.account_shares (owner_id, grantee_id, can_edit) values ($1, $2, false)",
          [alice, bob],
        ),
      );

      const seen = await asUser(db, bob, (c) =>
        c.query("select name from public.people where owner_id = $1", [alice]),
      );
      expect(seen.rows.length).toBeGreaterThan(0);

      // ב-RLS, עדכון שאין עליו הרשאה אינו זורק שגיאה: השורות פשוט אינן
      // גלויות לעדכון, ולכן אף שורה לא משתנה. זה מה שחשוב להוכיח.
      const before = seen.rows.map((r) => r.name);
      const attempt = await asUser(db, bob, (c) =>
        c.query("update public.people set name = $1 where owner_id = $2", ["שונה", alice]),
      );
      expect(attempt.rowCount).toBe(0);

      const after = await asUser(db, alice, (c) =>
        c.query("select name from public.people where owner_id = $1", [alice]),
      );
      expect(after.rows.map((r) => r.name)).toEqual(before);

      const insertCode = await expectDenied(() =>
        asUser(db, bob, (c) =>
          c.query("insert into public.people (owner_id, name) values ($1, $2)", [alice, "חדש"]),
        ),
      );
      expect(insertCode).toBe("42501");
    });

    it("שיתוף עם הרשאת עריכה מאפשר גם לשנות", async () => {
      await asUser(db, alice, (c) =>
        c.query(
          "update public.account_shares set can_edit = true where owner_id = $1 and grantee_id = $2",
          [alice, bob],
        ),
      );

      const updated = await asUser(db, bob, (c) =>
        c.query("update public.people set name = $1 where owner_id = $2 returning name", [
          "עודכן בידי שותף",
          alice,
        ]),
      );
      expect(updated.rows[0].name).toBe("עודכן בידי שותף");
    });

    it("גם שותף עם הרשאת עריכה לא נוגע בקישורי השיתוף של הבעלים", async () => {
      await asUser(db, alice, (c) =>
        c.query(
          "insert into public.share_links (owner_id, token_hash, content) values ($1, $2, 'all')",
          [alice, "hash-for-test"],
        ),
      );

      const seen = await asUser(db, bob, (c) => c.query("select * from public.share_links"));
      expect(seen.rows).toHaveLength(0);

      const code = await expectDenied(() =>
        asUser(db, bob, (c) =>
          c.query(
            "insert into public.share_links (owner_id, token_hash, content) values ($1, $2, 'all')",
            [alice, "hash-from-bob"],
          ),
        ),
      );
      expect(code).toBe("42501");
    });

    it("ביטול השיתוף מנתק את הגישה מיד", async () => {
      await asUser(db, alice, (c) =>
        c.query("delete from public.account_shares where owner_id = $1 and grantee_id = $2", [
          alice,
          bob,
        ]),
      );

      const seen = await asUser(db, bob, (c) =>
        c.query("select * from public.people where owner_id = $1", [alice]),
      );
      expect(seen.rows).toHaveLength(0);
    });
  });
});
