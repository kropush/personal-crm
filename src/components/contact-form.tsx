"use client";

import { Select } from "@base-ui/react/select";
import { Check, ChevronDown, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useId, useRef } from "react";

import { createContactAction, updateContactAction } from "@/app/actions";
import { ContactGroupFields } from "@/components/contact-group-fields";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Group } from "@/db/schema";
import { CONTACT_LIMITS } from "@/lib/form-constants";
import type { ContactFormValues } from "@/lib/validation";

const EMPTY_VALUES: ContactFormValues = {
  name: "",
  about: "",
  howWeMet: "",
  phone: "",
  email: "",
  birthDate: { day: "", month: "", year: "" },
  groupIds: [],
  newGroupName: "",
  newGroupNames: [],
};

const BIRTH_MONTH_OPTIONS = [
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
].map((label, index) => ({ label, value: index === 0 ? "" : String(index) }));

type ContactFormProps = {
  groups: Group[];
  // Given when editing an existing contact; without it the form adds a new one
  contact?: { id: number; values: ContactFormValues };
};

export function ContactForm(props: ContactFormProps) {
  // Next.js keeps a page mounted after the user leaves it, with whatever was
  // typed. A new key on every fresh visit starts the form from the saved data
  // instead of an abandoned draft, while the browser's Back button still
  // brings the draft back.
  const { bfcacheId } = useRouter();
  return <ContactFormFields key={bfcacheId} {...props} />;
}

function ContactFormFields({ contact, groups }: ContactFormProps) {
  const [state, formAction, isPending] = useActionState(
    contact ? updateContactAction.bind(null, contact.id) : createContactAction,
    { values: contact?.values ?? EMPTY_VALUES, fieldErrors: {} },
  );
  const formRef = useRef<HTMLFormElement>(null);
  const birthDateId = useId();
  const birthDayId = `${birthDateId}-day`;
  const birthMonthId = `${birthDateId}-month`;
  const birthMonthLabelId = `${birthMonthId}-label`;
  const birthYearId = `${birthDateId}-year`;
  const birthDateErrorId = `${birthDateId}-error`;
  const { values, fieldErrors, formError } = state;
  const birthDateError = fieldErrors.birthDate;
  const birthDateFieldProps = {
    "aria-invalid": Boolean(birthDateError),
    "aria-describedby": birthDateError ? birthDateErrorId : undefined,
  };

  // After a failed save, put the cursor into the first field that needs fixing
  useEffect(() => {
    formRef.current?.querySelector<HTMLElement>("[aria-invalid='true']")?.focus();
  }, [state]);

  return (
    // Fields are checked on the server, so every message is in Russian
    // and looks the same in any browser
    <form ref={formRef} action={formAction} noValidate>
      <FieldGroup>
        <Field data-invalid={Boolean(fieldErrors.name)}>
          <FieldLabel htmlFor="name">Имя</FieldLabel>
          <Input
            id="name"
            name="name"
            defaultValue={values.name}
            maxLength={CONTACT_LIMITS.name}
            placeholder="Анна Смирнова"
            autoComplete="off"
            autoFocus
            required
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby={fieldErrors.name ? "name-error" : undefined}
          />
          <FieldError id="name-error">{fieldErrors.name}</FieldError>
        </Field>

        <Field data-invalid={Boolean(fieldErrors.about)}>
          <FieldLabel htmlFor="about">Кто это</FieldLabel>
          <Input
            id="about"
            name="about"
            defaultValue={values.about}
            maxLength={CONTACT_LIMITS.about}
            placeholder="Стоматолог, одноклассник, коллега Миши"
            autoComplete="off"
            aria-invalid={Boolean(fieldErrors.about)}
            aria-describedby={fieldErrors.about ? "about-error" : undefined}
          />
          <FieldError id="about-error">{fieldErrors.about}</FieldError>
        </Field>

        <Field data-invalid={Boolean(fieldErrors.howWeMet)}>
          <FieldLabel htmlFor="howWeMet">Откуда знакомы</FieldLabel>
          <Textarea
            id="howWeMet"
            name="howWeMet"
            defaultValue={values.howWeMet}
            maxLength={CONTACT_LIMITS.howWeMet}
            placeholder="Познакомились на свадьбе у Оли в 2023 году"
            autoComplete="off"
            aria-invalid={Boolean(fieldErrors.howWeMet)}
            aria-describedby={fieldErrors.howWeMet ? "howWeMet-error" : undefined}
          />
          <FieldError id="howWeMet-error">{fieldErrors.howWeMet}</FieldError>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={Boolean(fieldErrors.phone)}>
            <FieldLabel htmlFor="phone">Телефон</FieldLabel>
            <Input
              id="phone"
              name="phone"
              type="tel"
              defaultValue={values.phone}
              maxLength={CONTACT_LIMITS.phone}
              placeholder="+7 900 000-00-00"
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors.phone)}
              aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
            />
            <FieldError id="phone-error">{fieldErrors.phone}</FieldError>
          </Field>

          <Field data-invalid={Boolean(fieldErrors.email)}>
            <FieldLabel htmlFor="email">Почта</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={values.email}
              maxLength={CONTACT_LIMITS.email}
              placeholder="anna@example.com"
              autoComplete="off"
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
            <FieldError id="email-error">{fieldErrors.email}</FieldError>
          </Field>
        </div>

        <FieldSet>
          <FieldLegend variant="label">Дата рождения</FieldLegend>
          <div className="grid grid-cols-4 gap-3">
            <Field data-invalid={Boolean(birthDateError)}>
              <FieldLabel htmlFor={birthDayId}>День</FieldLabel>
              <Input
                id={birthDayId}
                name="birthDay"
                inputMode="numeric"
                defaultValue={values.birthDate.day}
                autoComplete="off"
                {...birthDateFieldProps}
              />
            </Field>
            <Field className="col-span-2" data-invalid={Boolean(birthDateError)}>
              <FieldLabel id={birthMonthLabelId} htmlFor={birthMonthId}>
                Месяц
              </FieldLabel>
              {/* Use the submitted month as the default when the form is reset. */}
              <Select.Root
                key={values.birthDate.month}
                name="birthMonth"
                items={BIRTH_MONTH_OPTIONS}
                defaultValue={values.birthDate.month}
                modal={false}
              >
                <Select.Trigger
                  id={birthMonthId}
                  aria-labelledby={birthMonthLabelId}
                  className="flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-base transition-colors outline-none hover:bg-muted/50 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm"
                  {...birthDateFieldProps}
                >
                  <Select.Value className="truncate" />
                  <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </Select.Trigger>
                <Select.Portal>
                  <Select.Positioner
                    align="start"
                    alignItemWithTrigger={false}
                    sideOffset={4}
                    className="z-50 w-(--anchor-width) min-w-36"
                  >
                    <Select.Popup
                      aria-label="Месяц рождения"
                      className="max-h-[min(var(--available-height),--spacing(64))] overflow-y-auto overscroll-contain rounded-card border border-line-2 bg-popover p-1 text-popover-foreground shadow-contact outline-none"
                    >
                      {BIRTH_MONTH_OPTIONS.map(({ label, value }) => (
                        <Select.Item
                          key={value}
                          value={value}
                          className="flex min-h-9 cursor-default items-center justify-between gap-2 rounded-lg px-2 text-sm outline-none data-highlighted:bg-muted data-selected:bg-primary/8 data-selected:text-primary max-sm:min-h-11"
                        >
                          <Select.ItemText>{label}</Select.ItemText>
                          <Select.ItemIndicator>
                            <Check aria-hidden className="size-4" />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.Popup>
                  </Select.Positioner>
                </Select.Portal>
              </Select.Root>
            </Field>
            <Field data-invalid={Boolean(birthDateError)}>
              <FieldLabel htmlFor={birthYearId}>Год</FieldLabel>
              <Input
                id={birthYearId}
                name="birthYear"
                inputMode="numeric"
                defaultValue={values.birthDate.year}
                autoComplete="off"
                {...birthDateFieldProps}
              />
            </Field>
          </div>
          <FieldError id={birthDateErrorId}>{birthDateError}</FieldError>
        </FieldSet>

        <FieldDescription>
          {contact
            ? "Обязательно только имя."
            : "Обязательно только имя. Заметки о разговорах можно будет добавлять в карточке контакта."}
        </FieldDescription>

        <ContactGroupFields groups={groups} state={state} disabled={isPending} />

        {formError && <FieldError>{formError}</FieldError>}

        <div className="flex items-center gap-2">
          <Button type="submit" size="lg" disabled={isPending}>
            {isPending && <LoaderCircle className="animate-spin" />}
            {contact ? "Сохранить изменения" : "Сохранить контакт"}
          </Button>
          <Link
            href={contact ? `/contacts/${contact.id}` : "/"}
            className={buttonVariants({ variant: "ghost", size: "lg" })}
          >
            Отмена
          </Link>
        </div>
      </FieldGroup>
    </form>
  );
}
