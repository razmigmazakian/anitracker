import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import bcrypt from "bcrypt";

const url = process.env.TEST_DATABASE_URL;

async function setup(t) {
  process.env.DATABASE_URL = url;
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
