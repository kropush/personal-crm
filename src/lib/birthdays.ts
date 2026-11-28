import type { Contact } from "@/db/schema";
import { isLeapYear } from "@/lib/calendar";
import { APP_TIME_ZONE } from "@/lib/time-zone";

type BirthdayContact = Pick<Contact, "id" | "name" | "birthDay" | "birthMonth" | "birthYear">;

const moscowDateFormat = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: APP_TIME_ZONE,
});

function moscowCalendarDay(now: Date) {
  const parts = moscowDateFormat.formatToParts(now);
  const part = (type: "year" | "month" | "day") =>
    Number(parts.find((item) => item.type === type)?.value);
  const day = new Date(0);
  day.setUTCFullYear(part("year"), part("month") - 1, part("day"));
  return day;
}

export function findUpcomingBirthdays(contacts: readonly BirthdayContact[], now: Date) {
  const today = moscowCalendarDay(now);

  // UTC represents the Moscow calendar dates without carrying a local time of day.
  return Array.from({ length: 7 }, (_, offset) => {
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + offset);
    return date;
  }).flatMap((date) => {
    const day = date.getUTCDate();
    const month = date.getUTCMonth() + 1;
    const year = date.getUTCFullYear();
    const observeLeapDay = month === 2 && day === 28 && !isLeapYear(year);

    // The contact query already sorts by name and ID for birthdays on the same day.
    return contacts
      .filter(
        ({ birthDay, birthMonth }) =>
          birthMonth === month && (birthDay === day || (observeLeapDay && birthDay === 29)),
      )
      .map(({ id, name, birthYear }) => ({
        id,
        name,
        date,
        age: birthYear === null ? null : year - birthYear,
      }));
  });
}
