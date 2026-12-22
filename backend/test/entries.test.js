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

test("only the owner may edit or delete an entry", { skip: !url }, async (t) => {
  const { a, b, base, path } = await setup(t);
  for (const method of ["POST", "GET", "PATCH", "DELETE"]) {
    assert.equal((await fetch(base + (method === "POST" ? "" : path), { method })).status, 401);
  }
  const original = await a("GET", path, 200);
  for (const body of [{}, { userId: "other" }, { animeId: "3" }, { episodesWatched: 29 }]) {
    await a("PATCH", path, 400, body);
  }
  for (const [method, data] of [["PATCH", { notes: "private" }], ["PATCH", { episodesWatched: 1 }], ["DELETE"]]) {
    assert.deepEqual(await b(method, path, 404, data), await b(method, "/missing", 404, data));
  }
  assert.deepEqual(await a("GET", path, 200), original);
  const changes = { status: "completed", score: 8.5, episodesWatched: 28, notes: "done" };
  const { entry } = await a("PATCH", path, 200, changes);
  for (const key of Object.keys(changes)) assert.equal(entry[key], changes[key]);
  const cleared = await a("PATCH", path, 200, { score: null, notes: null });
  assert.equal(cleared.entry.notes, null);
  assert.equal(cleared.entry.score, null);
  assert.equal(cleared.entry.status, "completed");
  await a("DELETE", path, 204);
  await a("GET", path, 404);
  assert.deepEqual(await a("GET", "", 200), { entries: [] });
});

test("title and status filters combine within the current account", { skip: !url }, async (t) => {
  const { a, b } = await setup(t);
  const { entry } = await a("POST", "", 201, { animeId: "3", status: "planned" });
  for (const query of ["?status=planned", "?q=YOUR%20name", "?status=planned&q=Name"]) {
    assert.deepEqual(await a("GET", query, 200), { entries: [entry] });
    assert.deepEqual(await b("GET", query, 200), { entries: [] });
  }
  for (const query of ["?status=watching&q=Name", "?q=absent"]) {
    assert.deepEqual(await a("GET", query, 200), { entries: [] });
  }
  for (const query of ["?status=invalid", "?q=a&q=b", "?userId=other"]) {
    await a("GET", query, 400);
  }
});
