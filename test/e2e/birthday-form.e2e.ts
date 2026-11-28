import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

import { login } from "./login-fixtures";

const MONTH_NAMES = [
  "Не выбран",
  "Январь",
  "Февраль",
  "Март",
  "Апрель",
  "Май",
  "Июнь",
  "Июль",
  "Август",
  "Сентябрь",
  "Октябрь",
  "Ноябрь",
  "Декабрь",
];

function birthDateFields(page: Page) {
  const group = page.getByRole("group", { name: "Дата рождения" });
  return [
    group.getByLabel("День", { exact: true }),
    group.getByRole("combobox", { name: "Месяц", exact: true }),
    group.getByLabel("Год", { exact: true }),
  ];
}

async function fillBirthDate(page: Page, [day, month, year]: [string, string, string]) {
  const [dayField, monthField, yearField] = birthDateFields(page);
  await expect(monthField).toBeVisible();
  await dayField.fill(day);
  await monthField.click();
  const options = page.getByRole("listbox", { name: "Месяц рождения" });
  await expect(options).toBeVisible();
  await options.getByRole("option", { name: MONTH_NAMES[Number(month)], exact: true }).click();
  await yearField.fill(year);
}

async function expectBirthDateFields(page: Page, [day, month, year]: [string, string, string]) {
  const [dayField, monthField, yearField] = birthDateFields(page);
  await expect(dayField).toHaveValue(day);
  await expect(monthField).toHaveText(MONTH_NAMES[Number(month)]);
  await expect(yearField).toHaveValue(year);
}

async function createContact(page: Page, name: string, birthDate?: [string, string, string]) {
  await page.goto("/contacts/new");
  await page.getByRole("textbox", { name: "Имя", exact: true }).fill(name);
  if (birthDate) await fillBirthDate(page, birthDate);
  await page.getByRole("button", { name: "Сохранить контакт" }).click();
  await page.getByRole("region", { name: "Список контактов" }).getByRole("link", { name }).click();
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await login(page, `birthday-form-${randomUUID()}@example.com`);
});

test("saves a full birth date and shows it in the card and edit form", async ({ page }) => {
  await createContact(page, "Anna Full Date", ["14", "6", "1991"]);
  await expect(page.getByRole("term").filter({ hasText: "Дата рождения" })).toBeVisible();
  await expect(page.getByText("14 июня 1991", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await expectBirthDateFields(page, ["14", "6", "1991"]);
  const month = birthDateFields(page)[1];
  await month.press("Enter");
  const options = page.getByRole("listbox", { name: "Месяц рождения" });
  await expect(options).not.toHaveCSS("border-top-left-radius", "0px");
  await expect(options.getByRole("option")).toHaveText(MONTH_NAMES);
  await expect(options.getByRole("option", { selected: true })).toHaveText("Июнь");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(options).toBeHidden();
  await expect(month).toHaveText("Июль");
});

test("saves a day and month without a birth year", async ({ page }) => {
  await createContact(page, "Anna Partial Date", ["14", "6", ""]);
  await expect(page.getByText("14 июня", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await expectBirthDateFields(page, ["14", "6", ""]);
});

test("saves a contact with empty birth date fields and omits the date from the card", async ({
  page,
}) => {
  await createContact(page, "Anna No Date", ["", "", ""]);
  await expect(page.getByRole("term").filter({ hasText: "Дата рождения" })).toHaveCount(0);
});

test("changes a saved birth date", async ({ page }) => {
  await createContact(page, "Anna Changed Date", ["14", "6", "1991"]);
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await fillBirthDate(page, ["16", "7", "1992"]);
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("16 июля 1992", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await expectBirthDateFields(page, ["16", "7", "1992"]);
});

test("clears only the birth year and keeps the day and month", async ({ page }) => {
  await createContact(page, "Anna Cleared Year", ["14", "6", "1991"]);
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await birthDateFields(page)[2].clear();
  await page.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByText("14 июня", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Изменить контакт" }).click();
  await expectBirthDateFields(page, ["14", "6", ""]);
});

async function expectRejectedNewBirthDate(
  page: Page,
  name: string,
  values: [string, string, string],
) {
  await page.goto("/contacts/new");
  await page.getByRole("textbox", { name: "Имя", exact: true }).fill(name);
  await fillBirthDate(page, values);
  await page.getByRole("button", { name: "Сохранить контакт" }).click();
  await expect(page.getByRole("group", { name: "Дата рождения" }).getByRole("alert")).toBeVisible();
  await expectBirthDateFields(page, values);
  await expect(page).toHaveURL("/contacts/new");

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Добавь первый контакт" })).toBeVisible();
}

test("rejects a day that does not exist in the month and keeps the input", async ({ page }) => {
  await expectRejectedNewBirthDate(page, "Invalid April Date", ["31", "4", ""]);
});

test("rejects incomplete birth dates without changing the saved value", async ({ page }) => {
  await createContact(page, "Anna Incomplete Date", ["14", "6", ""]);
  const card = page.url();
  await page.getByRole("link", { name: "Изменить контакт" }).click();

  for (const values of [
    ["14", "", ""],
    ["", "", "1991"],
  ] as const) {
    await fillBirthDate(page, [...values]);
    await page.getByRole("button", { name: "Сохранить изменения" }).click();
    await expect(
      page.getByRole("group", { name: "Дата рождения" }).getByRole("alert"),
    ).toBeVisible();
    await expectBirthDateFields(page, [...values]);
  }

  await page.goto(card);
  await expect(page.getByText("14 июня", { exact: true })).toBeVisible();
});

test("rejects February 29 in a non-leap birth year", async ({ page }) => {
  await expectRejectedNewBirthDate(page, "Invalid Leap Date", ["29", "2", "1991"]);
});
