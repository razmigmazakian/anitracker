import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .pipe(z.email({ error: "Enter a valid email address." })),
  password: z
    .string()
    .min(6, { error: "Password must be at least 6 characters." }),
});
export const registrationSchema = loginSchema.extend({
  username: z.string().trim().min(1, "Enter a username.").max(30, "Use at most 30 characters."),
});
