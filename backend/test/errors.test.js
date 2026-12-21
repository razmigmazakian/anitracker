import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { Prisma } from "@prisma/client";
import express from "express";
import { app } from "../src/app.js";
import { errorHandler } from "../src/middleware/errors.js";

async function listen(t, application) {
  const server = application.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  return `http://127.0.0.1:${server.address().port}`;
}

test("unknown routes and JSON parser failures return safe JSON", async (t) => {
  const base = await listen(t, app);
  for (const [body, status, message] of [
    ["{}", 404, "Route not found"],
    ['{"password":', 400, "Invalid JSON body"],
    [JSON.stringify({ data: "x".repeat(32768) }), 413, "Request body too large"],
  ]) {
    const response = await fetch(base + "/missing", {
      method: "POST", headers: { "Content-Type": "application/json" }, body,
    });
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error: { message } });
  }
});

test("database and unexpected failures never expose internal messages", async (t) => {
  const fixture = express();
  fixture.get("/:code", async (req) => {
    const { code } = req.params;
    if (code === "unknown") throw new Error("private data");
    throw new Prisma.PrismaClientKnownRequestError("private data", { code, clientVersion: "6" });
  });
  fixture.use(errorHandler);
  const base = await listen(t, fixture);
  for (const [code, status, message] of [
    ["P2002", 409, "Record already exists"],
    ["P2025", 404, "Record not found"],
    ["P1000", 500, "Internal server error"],
    ["unknown", 500, "Internal server error"],
  ]) {
    const response = await fetch(base + "/" + code);
    assert.equal(response.status, status);
    assert.deepEqual(await response.json(), { error: { message } });
  }
});
