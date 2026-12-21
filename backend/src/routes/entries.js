import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { validate } from "../middleware/validate.js";
import { createEntry } from "../schemas/entries.js";

export const entriesRouter = Router();
entriesRouter.use(requireAuth);

function ownedEntry(req) {
  return { id: req.params.id, userId: req.userId };
}

entriesRouter.get("/", async (req, res) => {
  const entries = await prisma.listEntry.findMany({
    where: { userId: req.userId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  res.json({ entries });
});

entriesRouter.get("/:id", async (req, res) => {
  const entry = await prisma.listEntry.findUniqueOrThrow({ where: ownedEntry(req) });
  res.json({ entry });
});

entriesRouter.post("/", validate(createEntry), async (req, res) => {
  const entry = await prisma.listEntry.create({
    data: { ...req.body, userId: req.userId },
  });
  res.status(201).json({ entry });
});
