import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";

const database = process.env.TEST_DATABASE_URL;

test("the app client handles authentication, account isolation and watchlist changes", {
  skip: !database,
}, async (t) => {
  process.env.DATABASE_URL = database;
  process.env.JWT_SECRET = randomUUID();
  const { app } = await import("../src/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const server = app.listen(0, "127.0.0.1");
  const users = [];
  t.after(async () => {
    server.close();
    await prisma.user.deleteMany({ where: { id: { in: users } } });
    await prisma.$disconnect();
  });
  await once(server, "listening");

  // The Expo client reads its configured URL when the module loads.
  process.env.EXPO_PUBLIC_API_URL = `http://127.0.0.1:${server.address().port}/`;
  const { apiRequest, ApiError } = await import("../../src/lib/api.ts");

  async function signIn() {
    const username = randomUUID().slice(0, 20);
    const credentials = { email: username + "@example.test", password: randomUUID() };
    const { user } = await apiRequest("/auth/register", {
      method: "POST", body: { ...credentials, username },
    });
    users.push(user.id);
    const { token } = await apiRequest("/auth/login", { method: "POST", body: credentials });
    assert.deepEqual(await apiRequest("/auth/me", { token }), { user });
    return token;
  }

  await assert.rejects(apiRequest("/entries"), { status: 401 });
  const owner = await signIn();
  const other = await signIn();
  const body = { animeId: "1", status: "watching", score: 8.5, notes: "Watch next" };
  await assert.rejects(apiRequest("/entries", {
    token: owner, method: "POST", body: { ...body, score: 11 },
  }), (error) => {
    assert.ok(error instanceof ApiError);
    assert.equal(error.status, 400);
    assert.ok(error.details.fieldErrors.score.length);
    return true;
  });

  const { entry } = await apiRequest("/entries", { token: owner, method: "POST", body });
  const path = `/entries/${entry.id}`;
  const increment = { method: "PATCH", body: { episodesWatched: 1 } };
  await assert.rejects(apiRequest(path, { ...increment, token: other }), { status: 404 });
  assert.deepEqual(await apiRequest("/entries", { token: other }), { entries: [] });

  const { entry: updated } = await apiRequest(path, { ...increment, token: owner });
  assert.equal(updated.episodesWatched, 1);
  assert.equal(updated.notes, body.notes);
  assert.equal(updated.score, body.score);
  assert.deepEqual(await apiRequest("/entries", { token: owner }), { entries: [updated] });

  // DELETE returns 204 without a JSON response body.
  assert.equal(await apiRequest(path, { token: owner, method: "DELETE" }), undefined);
  assert.deepEqual(await apiRequest("/entries", { token: owner }), { entries: [] });
});
