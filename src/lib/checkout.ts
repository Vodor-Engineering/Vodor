// What the buyer types at checkout. The API checks it all again; these give the message before the trip.
import { z } from "zod";

// A Bangladeshi mobile number as the API's NormalizePhone accepts it: spaces, dashes and brackets aside,
// with or without +880.
const MOBILE = /^(?:\+?880|0)1[3-9]\d{8}$/;

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Enter your phone number.")
  .refine((v) => MOBILE.test(v.replace(/[\s()-]/g, "")), "Enter a valid Bangladeshi mobile number, like 01712345678.");

// In the order the form shows them, so the first issue is the first field to fix.
export const deliverySchema = z.object({
  first: z.string().trim().min(1, "Enter your first name."),
  last: z.string().trim(),
  address: z.string().trim().min(1, "Enter your delivery address."),
  zone: z.string().min(1, "Choose a delivery area."),
  note: z.string().trim(),
});

export type Delivery = z.infer<typeof deliverySchema>;

// The track page: an order number as the shop shows it (#12 or 12), and the phone it was placed with.
export const trackSchema = z.object({
  number: z
    .string()
    .trim()
    .regex(/^#?\d{1,9}$/, "Enter your order number, like 12.")
    .transform((v) => Number(v.replace("#", ""))),
  phone: phoneSchema,
});

/** The first problem's message, or "" when the value is fine. */
export const firstError = (r: z.ZodSafeParseResult<unknown>) => (r.success ? "" : r.error.issues[0].message);
