import bcrypt from "bcrypt";
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { issueToken } from "../lib/token.js";
import { sendError } from "../middleware/errors.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validate } from "../middleware/validate.js";
import { loginSchema, registerSchema } from "../schemas/auth.js";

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

// Use the same bcrypt work factor even when the email is unknown.
const dummyHash = "$2b$12$M8Ci2cfFK4R2Tl5OMF3f.ORujTcP52RwW/kphMZxyJB5K2B1Naeee";

authRouter.post("/login", validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const account = await prisma.user.findUnique({
    where: { email },
    select: { ...publicUser, passwordHash: true },
  });
  const matches = await bcrypt.compare(password, account?.passwordHash ?? dummyHash);
  if (!account || !matches) {
    return sendError(res, 401, "Invalid email or password");
  }

  const { passwordHash, ...user } = account;
  res.set("Cache-Control", "no-store").json({ user, token: issueToken(user.id) });
});

authRouter.get("/me", requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.userId },
    select: publicUser,
  });
  if (!user) return sendError(res, 401, "Authentication required");
  res.set("Cache-Control", "no-store").json({ user });
});
