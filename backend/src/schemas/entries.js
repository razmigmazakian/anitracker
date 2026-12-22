import { ListStatus } from "@prisma/client";
import { z } from "zod";
import { catalogue } from "../../../src/data/catalogue.ts";

const limits = new Map(catalogue.map(({ id, episodes }) => [id, episodes]));

const fields = z.strictObject({
  status: z.enum(ListStatus),
  episodesWatched: z.int().nonnegative().optional(),
  score: z.number().min(1).max(10).nullish(),
  notes: z.string().max(200).refine((value) => !value.includes("\0")).nullish(),
});

export function withinLimit(animeId, count) {
  return count === undefined || count <= limits.get(animeId);
}

export const createEntry = fields.extend({
  animeId: z.string().refine((id) => limits.has(id), "Unknown anime"),
}).refine(({ animeId, episodesWatched }) => withinLimit(animeId, episodesWatched), {
  path: ["episodesWatched"],
  message: "Episode count exceeds the series length",
});

export const updateEntry = fields.partial().refine(
  (data) => Object.keys(data).length > 0,
  "Provide at least one field to update",
);

export const entryFilters = z.strictObject({
  status: z.enum(ListStatus).optional(),
  q: z.string().trim().max(200).toLowerCase().optional(),
});
