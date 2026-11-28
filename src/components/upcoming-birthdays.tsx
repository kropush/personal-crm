import Link from "next/link";
import { connection } from "next/server";

import { ContactAvatar } from "@/components/contact-avatar";
import { findUpcomingBirthdays } from "@/lib/birthdays";
import { findContactsWithBirthdays } from "@/lib/contacts";
import { formatAge, formatBirthDate, formatNumber } from "@/lib/format";
import { getContactFilterGroup } from "@/lib/groups";
import { firstValue } from "@/lib/search-params";
import { requireUser } from "@/lib/session";

type SearchParams = PageProps<"/">["searchParams"];

export async function UpcomingBirthdays({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { id: ownerId } = await requireUser();
  const params = await searchParams;
  if (firstValue(params.q).trim()) return null;

  const group = await getContactFilterGroup(ownerId, params.group);
  const contacts = await findContactsWithBirthdays(ownerId, group?.id);
  const birthdays = findUpcomingBirthdays(contacts, new Date());
  if (birthdays.length === 0) return null;

  return (
    <section aria-labelledby="birthdays-heading" className="mb-4 flex flex-col gap-3">
      <h2
        id="birthdays-heading"
        className="font-mono text-label tracking-label text-muted-foreground uppercase"
      >
        Скоро день рождения · {formatNumber(birthdays.length)}
      </h2>
      <ul className="divide-y divide-line-2 overflow-hidden rounded-card bg-card shadow-contact">
        {birthdays.map(({ id, name, date, age }) => (
          <li key={id}>
            <Link
              href={`/contacts/${id}`}
              className="flex items-center gap-3 px-4 py-3 outline-none hover:bg-muted focus-visible:bg-muted sm:px-5"
            >
              <ContactAvatar name={name} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{name}</div>
                <div className="text-sm text-muted-foreground sm:truncate">
                  <time dateTime={date.toISOString().slice(0, 10)}>
                    {formatBirthDate(date.getUTCDate(), date.getUTCMonth() + 1, null)}
                  </time>
                  {age !== null && ` · ${formatAge(age)}`}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
