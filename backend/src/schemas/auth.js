import { z } from "zod";

export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  password: z.string().min(6).refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 bytes",
  ),
});

export const registerSchema = loginSchema.extend({
  username: z.string().trim().min(1).max(30),
});
