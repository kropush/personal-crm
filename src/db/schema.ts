import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";
import { KEEP_IN_TOUCH_FREQUENCIES } from "./keep-in-touch";

export { account, magicLinkRequests, session, user, verification } from "./auth-schema";

export const keepInTouchFrequency = pgEnum("keep_in_touch_frequency", KEEP_IN_TOUCH_FREQUENCIES);

export const contacts = pgTable(
  "contacts",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id),
    name: text().notNull(),
    // Who this person is: occupation, role in my life
    about: text(),
    // Where we know each other from
    howWeMet: text("how_we_met"),
    phone: text(),
    email: text(),
    birthDay: integer("birth_day"),
    birthMonth: integer("birth_month"),
    birthYear: integer("birth_year"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    keepInTouchFrequency: keepInTouchFrequency("keep_in_touch_frequency"),
    // When the frequency was chosen last: the countdown starts here
    // while there are no notes and no "contacted" mark yet
    keepInTouchSetAt: timestamp("keep_in_touch_set_at", { withTimezone: true }),
    // The latest "contacted" mark; earlier ones are not kept
    lastContactedAt: timestamp("last_contacted_at", { withTimezone: true }),
  },
  (table) => [
    unique("contacts_owner_id_id_unique").on(table.ownerId, table.id),
    check(
      "contacts_birth_date_check",
      sql`(${table.birthDay} is null and ${table.birthMonth} is null and ${table.birthYear} is null)
        or (${table.birthDay} is not null and ${table.birthMonth} is not null
          and ${table.birthDay} between 1 and 31 and ${table.birthMonth} between 1 and 12
          and (${table.birthYear} is null or ${table.birthYear} > 0))`,
    ),
    check(
      "contacts_keep_in_touch_set_at_check",
      sql`(${table.keepInTouchFrequency} is null) = (${table.keepInTouchSetAt} is null)`,
    ),
  ],
);

// A note is written after a conversation: what we talked about and agreed on
export const notes = pgTable(
  "notes",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    contactId: integer("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    body: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notes_contact_id_idx").on(table.contactId)],
);

export const groups = pgTable(
  "groups",
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    ownerId: text("owner_id")
      .notNull()
      .references(() => user.id),
    name: text().notNull(),
  },
  (table) => [unique("groups_owner_id_id_unique").on(table.ownerId, table.id)],
);

export const contactGroups = pgTable(
  "contact_groups",
  {
    contactId: integer("contact_id").notNull(),
    groupId: integer("group_id").notNull(),
    ownerId: text("owner_id").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.contactId, table.groupId] }),
    index("contact_groups_group_id_idx").on(table.groupId),
    foreignKey({
      name: "contact_groups_owner_contact_fk",
      columns: [table.ownerId, table.contactId],
      foreignColumns: [contacts.ownerId, contacts.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "contact_groups_owner_group_fk",
      columns: [table.ownerId, table.groupId],
      foreignColumns: [groups.ownerId, groups.id],
    }).onDelete("cascade"),
  ],
);

export type Contact = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
export type Group = Pick<typeof groups.$inferSelect, "id" | "name">;
export type Note = typeof notes.$inferSelect;
export type NewNote = typeof notes.$inferInsert;
