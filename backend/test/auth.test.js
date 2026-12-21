import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

const url = process.env.TEST_DATABASE_URL;

async function setup(t) {
  process.env.DATABASE_URL = url;
  process.env.JWT_SECRET = randomUUID();
  const { app } = await import("../src/app.js");
  const { prisma } = await import("../src/lib/prisma.js");
  const server = app.listen(0, "127.0.0.1");
  const email = randomUUID() + "@example.com";
  const username = randomUUID().slice(0, 20);
  const account = { email, username, password: randomUUID() };
  t.after(async () => {
    server.close();
    await prisma.user.deleteMany({ where: { OR: [{ email }, { username }] } });
    await prisma.$disconnect();
  });
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}/auth`;
  async function post(path, data, status) {
    const response = await fetch(base + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    assert.equal(response.status, status);
    return response.json();
  }
  return { account, base, post, prisma };
}

test("registration validates, hashes and returns only public fields", { skip: !url }, async (t) => {
  const { account, post, prisma } = await setup(t);
  for (const fields of [
    { email: "invalid" }, { username: " " }, { password: "short" },
    { password: "🙂".repeat(19) }, { id: "injected" },
  ]) {
    await post("/register", { ...account, ...fields }, 400);
  }
  const { email, username, password } = account;
  const result = await post("/register", {
    ...account, email: email.toUpperCase(), username: " " + username,
  }, 201);
  const row = await prisma.user.findUniqueOrThrow({ where: { email } });
  assert.deepEqual(result, { user: { id: row.id, email, username, createdAt: row.createdAt.toISOString() } });
  assert.ok(await bcrypt.compare(password, row.passwordHash));
  await post("/register", { ...account, username: "other" }, 409);
  await post("/register", { ...account, email: "other-" + email }, 409);
});

test("login rejects invalid credentials and issues a limited JWT", { skip: !url }, async (t) => {
  const { account, post } = await setup(t);
  const { email, password } = account;
  const { user } = await post("/register", account, 201);
  const wrong = await post("/login", { email, password: "incorrect" }, 401);
  const unknown = await post("/login", { email: "other-" + email, password }, 401);
  assert.deepEqual(wrong, unknown);
  const result = await post("/login", { email: email.toUpperCase(), password }, 200);
  assert.deepEqual(result.user, user);
  const claims = jwt.verify(result.token, process.env.JWT_SECRET, {
    algorithms: ["HS256"], issuer: "anitracker-api",
  });
  assert.equal(claims.sub, user.id);
  assert.equal(claims.exp - claims.iat, 7 * 86400);
  assert.deepEqual(Object.keys(claims).sort(), ["exp", "iat", "iss", "sub"]);

  delete process.env.JWT_SECRET;
  const failure = await post("/login", { email, password }, 500);
  assert.deepEqual(failure, { error: { message: "Internal server error" } });
});

test("me restores only a valid session for an existing account", { skip: !url }, async (t) => {
  const { account, post, base, prisma } = await setup(t);
  const { email, password } = account;
  const { user } = await post("/register", account, 201);
  const { token } = await post("/login", { email, password }, 200);
  const me = (authorization) => fetch(base + "/me", {
    headers: authorization ? { Authorization: authorization } : {},
  });
  for (const header of [null, "Bearer malformed", "Basic " + token, "Bearer " + token + " extra"]) {
    const response = await me(header);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: { message: "Authentication required" } });
  }
  const response = await me("Bearer " + token);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { user });
  await prisma.user.delete({ where: { id: user.id } });
  assert.equal((await me("Bearer " + token)).status, 401);
});
