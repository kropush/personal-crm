import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { deleteContactAction } from "@/app/actions";
import { BackLink } from "@/components/back-link";
import { ContactAvatar } from "@/components/contact-avatar";
import { DeleteItemButton } from "@/components/delete-item-button";
import { GroupTags } from "@/components/group-tags";
import { KeepInTouchControl } from "@/components/keep-in-touch-control";
import { NoteForm } from "@/components/note-form";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getContact, getKeepInTouchStatus, getNotes } from "@/lib/contacts";
import { formatBirthDate, formatDateTime, getPhoneHref } from "@/lib/format";
import { getContactGroups } from "@/lib/groups";
import { requireUser } from "@/lib/session";
import { cn } from "@/lib/utils";
import { parseRecordId } from "@/lib/validation";

type Params = PageProps<"/contacts/[id]">["params"];

async function loadContact(params: Params, ownerId: string) {
  const { id } = await params;
  const contactId = parseRecordId(id);
  return contactId ? getContact(ownerId, contactId) : undefined;
}

export async function generateMetadata({ params }: PageProps<"/contacts/[id]">): Promise<Metadata> {
  const { id: ownerId } = await requireUser();
  const contact = await loadContact(params, ownerId);
  return { title: contact?.name ?? "Контакт не найден" };
}

export default function ContactPage({ params }: PageProps<"/contacts/[id]">) {
  return (
    <main className="flex flex-col gap-6">
      <BackLink href="/">Все контакты</BackLink>
      <Suspense fallback={<ContactCardSkeleton />}>
        <ContactCard params={params} />
      </Suspense>
    </main>
  );
}

async function ContactCard({ params }: { params: Params }) {
  const { id: ownerId } = await requireUser();
  const contact = await loadContact(params, ownerId);
  if (!contact) {
    notFound();
  }
  const [notes, keepInTouchStatus, groups] = await Promise.all([
    getNotes(ownerId, contact.id),
    getKeepInTouchStatus(ownerId, contact.id),
    getContactGroups(ownerId, contact.id),
  ]);
  if (!keepInTouchStatus) {
    // Deleted in another browser a moment ago
    notFound();
  }
  const phoneHref = contact.phone ? getPhoneHref(contact.phone) : null;
  const birthDate =
    contact.birthDay !== null && contact.birthMonth !== null
      ? formatBirthDate(contact.birthDay, contact.birthMonth, contact.birthYear)
      : null;
  const hasDetails = contact.howWeMet || contact.phone || contact.email || birthDate;

  return (
    <>
      <header className="flex items-center gap-4">
        <ContactAvatar name={contact.name} className="size-14 text-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-title font-medium break-words">{contact.name}</h1>
          {contact.about && <p className="break-words text-muted-foreground">{contact.about}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/contacts/${contact.id}/edit`}
            aria-label="Изменить контакт"
            // cn() lets the outline border win over the base transparent one
            className={cn(
              buttonVariants({ variant: "outline", size: "lg" }),
              "max-sm:size-10 max-sm:px-0",
            )}
          >
            <Pencil />
            {/* Icon only on phones, so the name keeps the room it needs */}
            <span className="hidden sm:inline">Изменить</span>
          </Link>
          <DeleteItemButton
            action={deleteContactAction.bind(null, contact.id)}
            label="Удалить контакт"
            title={`Удалить контакт «${contact.name}»?`}
            description="Вместе с контактом удалятся все его заметки. Вернуть не получится."
          />
        </div>
      </header>

      {(groups.length > 0 || hasDetails) && (
        <div className="flex flex-col gap-3">
          <GroupTags groups={groups} large />
          {hasDetails && (
            <dl className="grid gap-x-6 gap-y-3 rounded-card bg-card p-4 text-sm shadow-contact sm:grid-cols-[10rem_1fr] sm:p-5">
              {contact.howWeMet && (
                <Detail label="Откуда знакомы">
                  <span className="whitespace-pre-wrap">{contact.howWeMet}</span>
                </Detail>
              )}
              {contact.phone && (
                <Detail label="Телефон">
                  {phoneHref ? (
                    <a href={phoneHref} className="underline-offset-4 hover:underline">
                      {contact.phone}
                    </a>
                  ) : (
                    contact.phone
                  )}
                </Detail>
              )}
              {contact.email && (
                <Detail label="Почта">
                  <a
                    href={`mailto:${contact.email}`}
                    className="underline-offset-4 hover:underline"
                  >
                    {contact.email}
                  </a>
                </Detail>
              )}
              {birthDate && <Detail label="Дата рождения">{birthDate}</Detail>}
            </dl>
          )}
        </div>
      )}

      <KeepInTouchControl contactId={contact.id} status={keepInTouchStatus} />

      <section className="flex flex-col gap-4">
        <h2 className="text-subtitle font-semibold">Заметки</h2>
        <NoteForm contactId={contact.id} />

        {notes.length === 0 ? (
          <p className="rounded-card border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Заметок пока нет. Запишите первую после разговора.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {notes.map((note) => (
              <li key={note.id} className="rounded-card bg-card p-4 shadow-card sm:p-5">
                <time
                  dateTime={note.createdAt.toISOString()}
                  className="font-mono text-label tracking-label text-muted-foreground uppercase"
                >
                  {formatDateTime(note.createdAt)}
                </time>
                <p className="mt-2 leading-relaxed break-words whitespace-pre-wrap">{note.body}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="contents">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function ContactCardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-4 w-40" />
        </div>
        <div className="flex gap-2">
          <Skeleton className="size-10 rounded-full sm:w-32" />
          <Skeleton className="size-10 rounded-full" />
        </div>
      </div>
      <Skeleton className="h-28 w-full rounded-card" />
      <Skeleton className="h-32 w-full rounded-card" />
      <Skeleton className="h-7 w-28" />
      <Skeleton className="h-24 w-full rounded-card" />
    </div>
  );
}
