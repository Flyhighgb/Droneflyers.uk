import { z } from "zod";

/** Empty string → null, otherwise a trimmed string. */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use ${max} characters or fewer.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .default(null);

/** Empty → null, otherwise a number within range. */
export const optNumber = (min: number, max: number, label = "Value") =>
  z
    .union([z.literal(""), z.coerce.number()])
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v === null || (Number.isFinite(v) && v >= min && v <= max), `${label} must be between ${min} and ${max}.`)
    .nullable()
    .default(null);

export const optDate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date.")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .default(null);

export const uuid = z.string().regex(/^[0-9a-f-]{36}$/i, "Invalid id.");

export function formObject(fd: FormData) {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
  return o;
}
