// @vitest-environment node
/**
 * התנהגות הסכימה: חברות אוטומטית בקבוצות, אילוצי פרטי החובה בנוכחות,
 * והגנה מפני דריסת שינוי חדש יותר בשינוי ישן.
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

describe.skipIf(!hasDb)("התנהגות הסכימה", () => {
  let db: pg.Client;
  let user: string;

  const groupId = async (systemKey: string): Promise<string> => {
    const { rows } = await asUser(db, user, (c) =>
      c.query("select id from public.groups where system_key = $1", [systemKey]),
    );
    return rows[0].id as string;
  };

  const addPerson = async (name: string): Promise<string> => {
    const { rows } = await asUser(db, user, (c) =>
      c.query("insert into public.people (owner_id, name) values ($1, $2) returning id", [
        user,
        name,
      ]),
    );
    return rows[0].id as string;
  };

  const memberOf = async (systemKey: string): Promise<string[]> => {
    const { rows } = await asUser(db, user, (c) =>
      c.query(
        `select p.name
         from public.group_members m
         join public.groups g on g.id = m.group_id
         join public.people p on p.id = m.person_id
         where g.system_key = $1 and m.deleted_at is null
         order by p.name`,
        [systemKey],
      ),
    );
    return rows.map((r) => r.name as string);
  };

  beforeAll(async () => {
    db = createClient();
    await db.connect();
    await cleanupStaleTestUsers(db);
    user = await createTestUser(db, "schema");
  }, 60_000);

  afterAll(async () => {
    if (db) {
      await cleanupTestUsers(db);
      await db.end();
    }
  });

  describe("חברות אוטומטית", () => {
    it("אדם חדש נכנס למליאה אוטומטית, ולא למזכירות", async () => {
      await addPerson("דנה");
      expect(await memberOf("plenum")).toEqual(["דנה"]);
      expect(await memberOf("secretariat")).toEqual([]);
    });

    it("מתן תפקיד מכניס למזכירות", async () => {
      const id = await addPerson("יונתן");
      await asUser(db, user, (c) =>
        c.query("insert into public.person_roles (person_id, role, owner_id) values ($1, $2, $3)", [
          id,
          "ethics_chair",
          user,
        ]),
      );
      expect(await memberOf("secretariat")).toEqual(["יונתן"]);
    });

    it("הסרת כל התפקידים מוציאה מהמזכירות, אבל לא מהמליאה", async () => {
      const { rows } = await asUser(db, user, (c) =>
        c.query("select id from public.people where name = $1", ["יונתן"]),
      );
      await asUser(db, user, (c) =>
        c.query("delete from public.person_roles where person_id = $1", [rows[0].id]),
      );
      expect(await memberOf("secretariat")).toEqual([]);
      expect(await memberOf("plenum")).toContain("יונתן");
    });

    it("מחיקה רכה של אדם מוציאה אותו מהקבוצות האוטומטיות", async () => {
      const id = await addPerson("רועי");
      expect(await memberOf("plenum")).toContain("רועי");

      await asUser(db, user, (c) =>
        c.query("update public.people set deleted_at = now() where id = $1", [id]),
      );
      expect(await memberOf("plenum")).not.toContain("רועי");

      await asUser(db, user, (c) =>
        c.query("update public.people set deleted_at = null where id = $1", [id]),
      );
      expect(await memberOf("plenum")).toContain("רועי");
    });
  });

  describe("פרטי חובה בנוכחות", () => {
    let meetingId: string;
    let personId: string;

    beforeAll(async () => {
      const plenum = await groupId("plenum");
      const { rows } = await asUser(db, user, (c) =>
        c.query(
          "insert into public.meetings (owner_id, group_id, name, date) values ($1, $2, $3, $4) returning id",
          [user, plenum, "ישיבת בדיקה", "2026-11-01"],
        ),
      );
      meetingId = rows[0].id;
      personId = await addPerson("נועה");
    });

    it("איחור בלי דקות נחסם", async () => {
      const code = await expectDenied(() =>
        asUser(db, user, (c) =>
          c.query(
            "insert into public.attendance (owner_id, meeting_id, person_id, status, justified) values ($1,$2,$3,'late',true)",
            [user, meetingId, personId],
          ),
        ),
      );
      expect(code).toBe("23514");
    });

    it("חיסור בלי הצדקה נחסם", async () => {
      const code = await expectDenied(() =>
        asUser(db, user, (c) =>
          c.query(
            "insert into public.attendance (owner_id, meeting_id, person_id, status) values ($1,$2,$3,'absent')",
            [user, meetingId, personId],
          ),
        ),
      );
      expect(code).toBe("23514");
    });

    it("רשומה מיובאת פטורה מדקות, כי הייצוא לא שמר אותן", async () => {
      const { rows } = await asUser(db, user, (c) =>
        c.query(
          `insert into public.attendance (owner_id, meeting_id, person_id, status, justified, source_label)
           values ($1,$2,$3,'late',false,'איחור לא מוצדק') returning late_minutes, source_label`,
          [user, meetingId, personId],
        ),
      );
      expect(rows[0].late_minutes).toBeNull();
      expect(rows[0].source_label).toBe("איחור לא מוצדק");
    });

    it("אותו אדם לא יכול להופיע פעמיים באותה ישיבה", async () => {
      const code = await expectDenied(() =>
        asUser(db, user, (c) =>
          c.query(
            "insert into public.attendance (owner_id, meeting_id, person_id, status) values ($1,$2,$3,'present')",
            [user, meetingId, personId],
          ),
        ),
      );
      expect(code).toBe("23505");
    });
  });

  describe("סנכרון בין מכשירים", () => {
    it("שינוי ישן לא דורס שינוי חדש יותר", async () => {
      const id = await addPerson("תמר");

      await asUser(db, user, (c) =>
        c.query(
          "update public.people set name = $1, client_updated_at = now() where id = $2",
          ["תמר — מהטלפון", id],
        ),
      );

      // מכשיר שהיה אופליין מנסה להעלות שינוי ישן יותר
      await asUser(db, user, (c) =>
        c.query(
          "update public.people set name = $1, client_updated_at = now() - interval '1 hour' where id = $2",
          ["תמר — מהמחשב", id],
        ),
      );

      const { rows } = await asUser(db, user, (c) =>
        c.query("select name from public.people where id = $1", [id]),
      );
      expect(rows[0].name).toBe("תמר — מהטלפון");
    });
  });

  describe("ישיבה מיובאת", () => {
    it("אותו מפתח ייבוא לא נכנס פעמיים", async () => {
      const plenum = await groupId("plenum");
      await asUser(db, user, (c) =>
        c.query(
          "insert into public.meetings (owner_id, group_id, name, date, import_key) values ($1,$2,$3,$4,$5)",
          [user, plenum, "חזרה", "2026-02-25", "plenum|חזרה|2026-02-25"],
        ),
      );

      const code = await expectDenied(() =>
        asUser(db, user, (c) =>
          c.query(
            "insert into public.meetings (owner_id, group_id, name, date, import_key) values ($1,$2,$3,$4,$5)",
            [user, plenum, "חזרה", "2026-02-25", "plenum|חזרה|2026-02-25"],
          ),
        ),
      );
      expect(code).toBe("23505");
    });
  });
});
