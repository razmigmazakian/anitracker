import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";

// Run with TEST_DATABASE_URL pointing to a migrated test database.
const url = process.env.TEST_DATABASE_URL;
test("PostgreSQL enforces account and entry constraints", { skip: !url }, async (t) => {
  const { PrismaClient } = await import("@prisma/client");
  const db = new PrismaClient({ datasourceUrl: url });
  t.after(() => db.$disconnect());

  const account = () => ({
    email: randomUUID() + "@example.test",
    username: randomUUID(),
    passwordHash: "fixture",
  });
  const a = account();
  const b = account();
  const ids = [];
  t.after(async () => {
    await db.user.deleteMany({ where: { id: { in: ids } } });
  });
  for (const data of [a, b]) {
    ids.push((await db.user.create({ data })).id);
  }
  for (const field of ["email", "username"]) {
    await assert.rejects(db.user.create({ data: { ...account(), [field]: a[field] } }), { code: "P2002" });
  }

  const add = (userId, fields = {}) => db.listEntry.create({
    data: { userId, animeId: "1", status: "onHold", ...fields },
  });
  const first = await add(ids[0], { score: 8.5 });
  assert.equal(first.episodesWatched, 0);
  assert.equal(first.score, 8.5);
  await add(ids[1]);
  await assert.rejects(add(ids[0]), { code: "P2002" });
  await assert.rejects(add(randomUUID()), { code: "P2003" });
  for (const fields of [{ score: 0 }, { score: 11 }, { episodesWatched: -1 }]) {
    await assert.rejects(add(ids[0], { animeId: "2", ...fields }), /check constraint/i);
  }

  await db.user.delete({ where: { id: ids[0] } });
  assert.equal(await db.listEntry.count({ where: { userId: ids[0] } }), 0);
  assert.equal(await db.listEntry.count({ where: { userId: ids[1] } }), 1);
});
