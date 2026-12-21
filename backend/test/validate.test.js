import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import express from "express";
import { z } from "zod";
import { validate } from "../src/middleware/validate.js";

test("validation reports field and form errors and forwards only parsed data", async (t) => {
  const schema = z.object({ username: z.string().trim().min(1), email: z.email() });
  const app = express();
  app.use(express.json());
  app.post("/", validate(schema), (req, res) => res.json(req.body));
  const server = app.listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const post = (data) => fetch(`http://127.0.0.1:${server.address().port}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });

  const invalid = await post({ username: "  ", email: "invalid" });
  assert.equal(invalid.status, 400);
  const { error } = await invalid.json();
  assert.equal(error.message, "Invalid request body");
  assert.ok(error.details.fieldErrors.username.length);
  assert.ok(error.details.fieldErrors.email.length);

  const missing = await post([]);
  assert.equal(missing.status, 400);
  assert.ok((await missing.json()).error.details.formErrors.length);

  const valid = await post({ username: "  Ada ", email: "ada@example.com", userId: "other" });
  assert.equal(valid.status, 200);
  assert.deepEqual(await valid.json(), { username: "Ada", email: "ada@example.com" });
});
