import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";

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
