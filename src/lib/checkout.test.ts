import { describe, expect, it } from "vitest";
import { deliverySchema, firstError, phoneSchema } from "./checkout";

describe("phoneSchema", () => {
  it.each(["01712345678", "01712 345678", "017-1234-5678", "(017) 12345678", "+8801812345678", "8801912345678", " 01312345678 "])(
    "accepts %j",
    (v) => expect(phoneSchema.safeParse(v).success).toBe(true),
  );

  it("keeps what the buyer typed, trimmed", () => {
    expect(phoneSchema.parse(" 01712 345678 ")).toBe("01712 345678");
  });

  it("asks for a number when it's empty", () => {
    expect(firstError(phoneSchema.safeParse("   "))).toBe("Enter your phone number.");
  });

  it.each(["12345", "01212345678", "0171234567", "017123456789", "+4401712345678", "01712abc678"])("rejects %j", (v) => {
    expect(firstError(phoneSchema.safeParse(v))).toBe("Enter a valid Bangladeshi mobile number, like 01712345678.");
  });
});

describe("deliverySchema", () => {
  const ok = { first: " Rahim ", last: "", address: " House 1, Dhanmondi ", zone: "Inside Dhaka", note: "" };

  it("trims the details", () => {
    expect(deliverySchema.parse(ok)).toEqual({ first: "Rahim", last: "", address: "House 1, Dhanmondi", zone: "Inside Dhaka", note: "" });
  });

  it("names the first missing field, in the form's order", () => {
    expect(firstError(deliverySchema.safeParse({ ...ok, first: " ", address: "", zone: "" }))).toBe("Enter your first name.");
    expect(firstError(deliverySchema.safeParse({ ...ok, address: "  ", zone: "" }))).toBe("Enter your delivery address.");
    expect(firstError(deliverySchema.safeParse({ ...ok, zone: "" }))).toBe("Choose a delivery area.");
  });

  it("passes with no error", () => {
    expect(firstError(deliverySchema.safeParse(ok))).toBe("");
  });
});
