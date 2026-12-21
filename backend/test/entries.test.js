import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import { issueToken } from "../src/lib/token.js";

const url = process.env.TEST_DATABASE_URL;

async function setup(t) {
  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = randomUUID();
  const { app } = await import("../src/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const server = app.listen(0, "127.0.0.1");
  const ids = [];
  t.after(async () => {
    server.close();
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/entries`;
  async function client() {
    const username = randomUUID().slice(0, 20);
    const user = await prisma.user.create({
      data: { username, email: username + "@example.test", passwordHash: "fixture" },
    });
    ids.push(user.id);
    const token = issueToken(user.id);
    return async (method, path, status, body) => {
      const response = await fetch(base + path, {
        method,
        headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status, method + " " + path);
      return status === 204 ? null : response.json();
    };
  }
  const a = await client();
  const b = await client();
  const entry = await prisma.listEntry.create({
    data: { userId: ids[0], animeId: "1", status: "watching" },
  });
  return { a, b, base, path: "/" + entry.id };
}

test("list and detail hide other users' entries", { skip: !url }, async (t) => {
  const { a, b, base, path } = await setup(t);
  assert.equal((await fetch(base)).status, 401);
  const { entry } = await a("GET", path, 200);
  assert.equal(entry.animeId, "1");
  assert.deepEqual(await a("GET", "", 200), { entries: [entry] });
  assert.deepEqual(await b("GET", "", 200), { entries: [] });
  assert.deepEqual(await b("GET", path, 404), await b("GET", "/missing", 404));
});

test("creation validates catalogue data and enforces per-user uniqueness", { skip: !url }, async (t) => {
  const { a, b } = await setup(t);
  const data = { animeId: "1", status: "planned" };
  for (const fields of [
    { userId: "other" }, { animeId: "unknown" }, { animeId: 1 }, { status: "bad" },
    { score: 11 }, { notes: "x".repeat(201) }, { episodesWatched: -1 },
    { episodesWatched: 1.5 }, { episodesWatched: 29 },
  ]) {
    await b("POST", "", 400, { ...data, ...fields });
  }
  await a("POST", "", 409, data);
  const { entry } = await b("POST", "", 201, data);
  assert.equal(entry.episodesWatched, 0);
  assert.deepEqual(await b("GET", "", 200), { entries: [entry] });
});
