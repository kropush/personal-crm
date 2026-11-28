import { describe, expect, it } from "vitest";

import { migrateDatabase } from "../src/db/migrations";
import { migrateThrough, openTestDatabase, testPostgresPort } from "./database";

describe.runIf(testPostgresPort > 0)("birthdays migration", () => {
  it("preserves old contacts and related data with empty birth dates", async () => {
    const database = await openTestDatabase();
    const { db, pool } = database;

    try {
      await migrateThrough(db, "0003_login");
      await pool.query(
        `insert into "user" (id, name, email) values ('owner', 'Owner', 'owner@example.com')`,
      );
      const { rows: contacts } = await pool.query(`
        insert into contacts
          (owner_id, name, about, how_we_met, phone, email,
           keep_in_touch_frequency, keep_in_touch_set_at, last_contacted_at)
        values
          ('owner', 'Anna', 'Friend', 'Tennis', '+70000000000', 'anna@example.com',
           'month', '2026-01-01', '2026-01-17'),
          ('owner', 'Boris', null, null, null, null, null, null, null)
        returning *
      `);
      const { rows: groups } = await pool.query(
        "insert into groups (owner_id, name) values ('owner', 'Friends') returning *",
      );
      const { rows: notes } = await pool.query(
        "insert into notes (contact_id, body) values ($1, 'Played tennis') returning *",
        [contacts[0].id],
      );
      const { rows: memberships } = await pool.query(
        "insert into contact_groups (contact_id, group_id, owner_id) values ($1, $2, 'owner') returning *",
        [contacts[0].id, groups[0].id],
      );

      await migrateDatabase(pool);

      expect((await pool.query("select * from contacts order by id")).rows).toEqual(
        contacts.map((contact) => ({
          ...contact,
          birth_day: null,
          birth_month: null,
          birth_year: null,
        })),
      );
      expect((await pool.query("select * from notes")).rows).toEqual(notes);
      expect((await pool.query("select * from groups")).rows).toEqual(groups);
      expect((await pool.query("select * from contact_groups")).rows).toEqual(memberships);
    } finally {
      await database.close();
    }
  });

  it("applies the full chain to an empty database and enforces birth date parts", async () => {
    const database = await openTestDatabase();
    const { pool } = database;

    try {
      await migrateDatabase(pool);
      await migrateDatabase(pool);
      expect(
        (await pool.query("select birth_day, birth_month, birth_year from contacts")).rows,
      ).toEqual([]);
      await pool.query(
        `insert into "user" (id, name, email) values ('owner', 'Owner', 'owner@example.com')`,
      );
      const insert = `insert into contacts (owner_id, name, birth_day, birth_month, birth_year)
                      values ('owner', 'Anna', $1, $2, $3)`;

      for (const parts of [
        [null, null, null],
        [29, 2, null],
        [14, 6, 1991],
      ]) {
        await expect(pool.query(insert, parts)).resolves.toMatchObject({ rowCount: 1 });
      }
      for (const parts of [
        [14, null, null],
        [null, 6, null],
        [null, null, 1991],
        [0, 6, null],
        [32, 6, null],
        [14, 13, null],
        [14, 6, 0],
      ]) {
        await expect(pool.query(insert, parts)).rejects.toMatchObject({ code: "23514" });
      }
    } finally {
      await database.close();
    }
  });
});
