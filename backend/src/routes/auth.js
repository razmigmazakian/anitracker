import bcrypt from "bcrypt";
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { validate } from "../middleware/validate.js";
import { registerSchema } from "../schemas/auth.js";

export const authRouter = Router();

const publicUser = { id: true, email: true, username: true, createdAt: true };

authRouter.post("/register", validate(registerSchema), async (req, res) => {
  const { email, username, password } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { email, username, passwordHash },
    select: publicUser,
  });
  res.status(201).json({ user });
});
