import { describe, expect, it } from "vitest";

import { findUpcomingBirthdays } from "./birthdays";
import { formatAge, formatBirthDate } from "./format";

function birthday(
  id: number,
  name: string,
  birthDay: number | null,
  birthMonth: number | null,
  birthYear: number | null = null,
) {
  return { id, name, birthDay, birthMonth, birthYear };
}

function displayDate(date: Date) {
  return formatBirthDate(date.getUTCDate(), date.getUTCMonth() + 1, null);
}

describe("upcoming birthdays", () => {
  it("includes today and six days ahead and keeps the query order for the same date", () => {
    const contacts = [
      birthday(2, "Борис", 16, 6),
      birthday(5, "Денис", 9, 6),
      birthday(6, "Елена", null, null),
      birthday(4, "Галина", 17, 6),
      birthday(3, "Вера", 16, 6),
      birthday(1, "Анна", 10, 6),
    ];
    const upcoming = findUpcomingBirthdays(contacts, new Date("2026-06-10T12:00:00Z"));
    expect(upcoming.map(({ name, date }) => [name, displayDate(date)])).toEqual([
      ["Анна", "10 июня"],
      ["Борис", "16 июня"],
      ["Вера", "16 июня"],
    ]);
  });

  it("moves the seven-day window at midnight in Moscow", () => {
    const contacts = [birthday(1, "Анна", 10, 6)];
    expect(findUpcomingBirthdays(contacts, new Date("2026-06-10T20:59:00Z"))).toHaveLength(1);
    expect(findUpcomingBirthdays(contacts, new Date("2026-06-10T21:01:00Z"))).toHaveLength(0);
  });

  it("includes the age only when the year is known", () => {
    const contacts = [birthday(1, "Анна", 12, 6, 1990), birthday(2, "Борис", 13, 6)];
    const [anna, boris] = findUpcomingBirthdays(contacts, new Date("2026-06-10T12:00:00Z"));
    expect([displayDate(anna.date), anna.age]).toEqual(["12 июня", 36]);
    expect([displayDate(boris.date), boris.age]).toEqual(["13 июня", null]);
    expect(formatAge(36)).toBe("36 лет");
    expect(formatAge(21)).toBe("21 год");
    expect(formatAge(22)).toBe("22 года");
  });

  it("includes January dates in December and calculates age in the next year", () => {
    const contacts = [birthday(1, "Анна", 2, 1, 1990)];
    const [upcoming] = findUpcomingBirthdays(contacts, new Date("2026-12-28T12:00:00Z"));
    expect(upcoming.date.toISOString()).toBe("2027-01-02T00:00:00.000Z");
    expect(displayDate(upcoming.date)).toBe("2 января");
    expect(upcoming.age).toBe(37);
  });

  it("shows February 29 birthdays on February 28 in a non-leap year", () => {
    const contacts = [birthday(1, "Анна", 29, 2, 1992)];
    const [upcoming] = findUpcomingBirthdays(contacts, new Date("2027-02-26T12:00:00Z"));
    expect(displayDate(upcoming.date)).toBe("28 февраля");
    expect(upcoming.age).toBe(35);
    expect(formatBirthDate(29, 2, 1992)).toBe("29 февраля 1992");
  });

  it("shows February 29 birthdays on February 29 in a leap year", () => {
    const contacts = [birthday(1, "Анна", 29, 2)];
    const [upcoming] = findUpcomingBirthdays(contacts, new Date("2028-02-26T12:00:00Z"));
    expect(displayDate(upcoming.date)).toBe("29 февраля");
    expect(upcoming.age).toBeNull();
    expect(formatBirthDate(29, 2, null)).toBe("29 февраля");
  });
});
