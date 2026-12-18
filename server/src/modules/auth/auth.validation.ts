import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/);

export const registerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  phone: phoneSchema,
  password: z.string().min(8).max(16),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .max(254)
    .refine(
      (value) =>
        z.string().email().safeParse(value).success || phoneSchema.safeParse(value).success,
    )
    .transform((value) => (value.includes("@") ? value.toLowerCase() : value)),
  password: z.string().min(8).max(16),
});
