import { z } from "zod";
import { catalogue } from "../../../src/data/catalogue.ts";
import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { sendError } from "../middleware/errors.js";
import { validate } from "../middleware/validate.js";
import { createEntry, entryFilters, updateEntry, withinLimit } from "../schemas/entries.js";

export const entriesRouter = Router();
entriesRouter.use(requireAuth);

function ownedEntry(req) {
  return { id: req.params.id, userId: req.userId };
}

entriesRouter.get("/", async (req, res) => {
  const result = entryFilters.safeParse(req.query);
  if (!result.success) {
    return sendError(res, 400, "Invalid filters", z.flattenError(result.error));
  }
  const { status, q } = result.data;
  const where = { userId: req.userId };
  if (status) where.status = status;
  if (q) {
    const ids = catalogue.filter((anime) => anime.title.toLowerCase().includes(q))
      .map((anime) => anime.id);
    where.animeId = { in: ids };
  }
  const entries = await prisma.listEntry.findMany({
    where,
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

entriesRouter.patch("/:id", validate(updateEntry), async (req, res) => {
  const where = ownedEntry(req);
  if (req.body.episodesWatched !== undefined) {
    const { animeId } = await prisma.listEntry.findUniqueOrThrow({
      where, select: { animeId: true },
    });
    if (!withinLimit(animeId, req.body.episodesWatched)) {
      return sendError(res, 400, "Invalid request body", {
        fieldErrors: { episodesWatched: ["Episode count exceeds the series length"] },
        formErrors: [],
      });
    }
  }
  const entry = await prisma.listEntry.update({ where, data: req.body });
  res.json({ entry });
});

entriesRouter.delete("/:id", async (req, res) => {
  await prisma.listEntry.delete({ where: ownedEntry(req) });
  res.sendStatus(204);
});
