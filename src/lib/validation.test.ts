import { describe, expect, it } from "vitest";

import { contactSchema } from "./validation";

describe("contact form validation", () => {
  const emptyDetails = {
    about: "",
    howWeMet: "",
    phone: "",
    email: "",
    birthDate: { day: "", month: "", year: "" },
  };

  it("rejects a blank contact name", () => {
    expect(contactSchema.safeParse({ ...emptyDetails, name: "  " }).success).toBe(false);
  });

  it("trims the contact name and keeps optional details empty", () => {
    expect(contactSchema.parse({ ...emptyDetails, name: " Anna " })).toEqual({
      name: "Anna",
      about: null,
      howWeMet: null,
      phone: null,
      email: null,
      birthDate: { birthDay: null, birthMonth: null, birthYear: null },
    });
  });

  it.each([
    { day: "31", month: "4", year: "" },
    { day: "14", month: "", year: "" },
    { day: "", month: "", year: "1991" },
    { day: "29", month: "2", year: "1991" },
    { day: "29", month: "2", year: "1900" },
    { day: "1.5", month: "6", year: "1991" },
  ])("rejects invalid birthday parts %j", (birthDate) => {
    expect(contactSchema.safeParse({ ...emptyDetails, name: "Anna", birthDate }).success).toBe(
      false,
    );
  });

  it.each(["", "1992", "2000"])("accepts February 29 with year %j", (year) => {
    const { birthDate } = contactSchema.parse({
      ...emptyDetails,
      name: "Anna",
      birthDate: { day: "29", month: "2", year },
    });
    expect(birthDate).toEqual({
      birthDay: 29,
      birthMonth: 2,
      birthYear: year ? Number(year) : null,
    });
  });
});
