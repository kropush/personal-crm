import { randomUUID } from "node:crypto";

import { expect, firefox, test as base, type Page } from "@playwright/test";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { getDatabaseConfig } from "../../src/db/config";
import { contactGroups, contacts, groups, user, type NewContact } from "../../src/db/schema";
import { APP_TIME_ZONE } from "../../src/lib/time-zone";
import { login } from "./login-fixtures";

type Database = ReturnType<typeof drizzle>;

const test = base.extend<{ db: Database }>({
  db: async ({}, runTest) => {
    const pool = new Pool(getDatabaseConfig());
    try {
      await runTest(drizzle({ client: pool }));
    } finally {
      await pool.end();
    }
  },
});

async function addContacts(page: Page, db: Database, values: Omit<NewContact, "ownerId">[]) {
  const email = `birthdays-${randomUUID()}@example.com`;
  await login(page, email);
  const [owner] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return db
    .insert(contacts)
    .values(values.map((value) => ({ ...value, ownerId: owner.id })))
    .returning();
}

function moscowDateIn(days: number) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    timeZone: APP_TIME_ZONE,
  }).formatToParts(new Date());
  const [day, month, year] = parts
    .filter(({ type }) => type !== "literal")
    .map(({ value }) => Number(value));
  return new Date(Date.UTC(year, month - 1, day + days));
}

function birthDate(date: Date, birthYear: number | null = null) {
  return { birthDay: date.getUTCDate(), birthMonth: date.getUTCMonth() + 1, birthYear };
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

function birthdays(page: Page) {
  return page.getByRole("region", { name: "Скоро день рождения" });
}

test("shows ordered birthdays with and without ages above reach-out reminders and opens a card", async ({
  page,
  db,
}) => {
  const soon = moscowDateIn(1);
  const later = moscowDateIn(3);
  const [withoutYear, withYear] = await addContacts(page, db, [
    { name: "Борис Безгода", ...birthDate(later) },
    { name: "Анна Сгодом", ...birthDate(soon, soon.getUTCFullYear() - 36) },
    {
      name: "Напоминание",
      keepInTouchFrequency: "week",
      keepInTouchSetAt: new Date("2020-01-01T12:00:00Z"),
    },
  ]);
  await page.goto("/");
  await expect(birthdays(page)).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 2, name: /^(Скоро день рождения|Пора связаться)/ }),
  ).toHaveText(["Скоро день рождения · 2", "Пора связаться · 1"]);
  const rows = birthdays(page).getByRole("link");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(withYear.name);
  await expect(rows.nth(0).getByText("АС", { exact: true })).toBeVisible();
  await expect(rows.nth(0)).toContainText(`${dateLabel(soon)} · 36 лет`);
  await expect(rows.nth(1)).toContainText(withoutYear.name);
  await expect(rows.nth(1).getByText(dateLabel(later), { exact: true })).toBeVisible();
  await expect(rows.nth(1)).not.toContainText(/\d+ (лет|год|года)/);
  await rows.nth(0).click();
  await expect(page.getByRole("heading", { level: 1, name: withYear.name })).toBeVisible();
});

test("hides birthdays while searching and restores them after clearing the search", async ({
  page,
  db,
}) => {
  const [contact] = await addContacts(page, db, [
    { name: "Именинник Поиск", ...birthDate(moscowDateIn(2)) },
  ]);
  await page.goto("/");
  await expect(birthdays(page).getByRole("link", { name: contact.name })).toBeVisible();

  await page.getByRole("textbox", { name: "Найти контакт по имени" }).fill(contact.name);
  await expect(birthdays(page)).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Список контактов" })
      .getByRole("link", { name: contact.name }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Очистить поиск" }).click();
  await expect(birthdays(page).getByRole("link", { name: contact.name })).toBeVisible();
});

test("filters upcoming birthdays by group and orders same-day birthdays by name", async ({
  page,
  db,
}) => {
  const date = birthDate(moscowDateIn(2));
  const [boris, anna, other] = await addContacts(page, db, [
    { name: "Борис", ...date },
    { name: "Анна", ...date },
    { name: "Без даты" },
  ]);
  const memberships = [
    { name: "Первая группа", contact: anna },
    { name: "Вторая группа", contact: boris },
    { name: "Третья группа", contact: other },
  ];
  for (const { name, contact } of memberships) {
    const [group] = await db.insert(groups).values({ name, ownerId: contact.ownerId }).returning();
    await db
      .insert(contactGroups)
      .values({ contactId: contact.id, groupId: group.id, ownerId: contact.ownerId });
  }

  await page.goto("/");
  await expect(birthdays(page)).toBeVisible();
  const filter = page.getByRole("button", { name: /^Фильтр по группе:/ });
  const rows = birthdays(page).getByRole("link");
  await filter.click();
  await page.getByRole("button", { name: "Первая группа", exact: true }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(anna.name);

  await filter.click();
  await page.getByRole("button", { name: "Третья группа", exact: true }).click();
  await expect(birthdays(page)).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Список контактов" }).getByRole("link", { name: other.name }),
  ).toHaveAttribute("href", `/contacts/${other.id}`);

  await filter.click();
  await page.getByRole("button", { name: "Все группы", exact: true }).click();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText(anna.name);
  await expect(rows.nth(1)).toContainText(boris.name);
});

test("keeps upcoming birthdays and contact cards private to each owner", async ({
  page,
  db,
  baseURL,
}) => {
  const date = birthDate(moscowDateIn(2));
  const [anna] = await addContacts(page, db, [{ name: "Анна Личная", ...date }]);
  const browser = await firefox.launch();
  try {
    const other = await browser.newPage({ baseURL });
    const [boris] = await addContacts(other, db, [{ name: "Борис Личный", ...date }]);
    for (const [ownerPage, own, foreign] of [
      [page, anna, boris],
      [other, boris, anna],
    ] as const) {
      await ownerPage.goto("/");
      await expect(birthdays(ownerPage).getByRole("link")).toHaveCount(1);
      await expect(birthdays(ownerPage).getByRole("link", { name: own.name })).toBeVisible();
      await ownerPage.goto(`/contacts/${foreign.id}`);
      await expect(ownerPage.getByRole("heading", { name: "Контакт не найден" })).toBeVisible();
    }
  } finally {
    await browser.close();
  }
});

test("removes a cleared birthday from the card and upcoming list while keeping the contact", async ({
  page,
  db,
}) => {
  const [contact] = await addContacts(page, db, [
    { name: "Очищаемая дата", ...birthDate(moscowDateIn(2), 1992) },
  ]);
  await page.goto("/");
  const birthdayLink = birthdays(page).getByRole("link", { name: contact.name });
  await expect(birthdayLink).toBeVisible();
  await birthdayLink.click();
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  const fields = page.getByRole("group", { name: "Дата рождения" });
  for (const label of ["День", "Год"]) {
    await fields.getByLabel(label, { exact: true }).clear();
  }
  await fields.getByRole("combobox", { name: "Месяц", exact: true }).click();
  await page
    .getByRole("listbox", { name: "Месяц рождения" })
    .getByRole("option", { name: "Не выбран", exact: true })
    .click();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByRole("heading", { level: 1, name: contact.name })).toBeVisible();
  await expect(page.getByRole("term").filter({ hasText: "Дата рождения" })).toHaveCount(0);
  await page.getByRole("link", { name: "Все контакты", exact: true }).click();
  await expect(birthdays(page)).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Список контактов" })
      .getByRole("link", { name: contact.name }),
  ).toBeVisible();
});
