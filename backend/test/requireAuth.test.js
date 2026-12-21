import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import jwt from "jsonwebtoken";
import { issueToken, verifyToken } from "../src/lib/token.js";

test("token verification requires a valid signature, issuer, subject and expiry", () => {
  const key = randomUUID();
  process.env.JWT_SECRET = key;
  const valid = { subject: "user-id", issuer: "anitracker-api", expiresIn: "1h" };
  assert.equal(verifyToken(issueToken("user-id")), "user-id");
  for (const token of [
    "malformed",
    jwt.sign({}, randomUUID(), valid),
    jwt.sign({}, key, { ...valid, algorithm: "HS512" }),
    jwt.sign({}, key, { ...valid, expiresIn: -1 }),
    jwt.sign({}, key, { ...valid, issuer: "other" }),
    jwt.sign({}, key, { ...valid, subject: "" }),
    jwt.sign({}, key, { subject: valid.subject, issuer: valid.issuer }),
  ]) {
    assert.equal(verifyToken(token), null);
  }
});
