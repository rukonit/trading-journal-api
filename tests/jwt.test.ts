import assert from "node:assert/strict";
import { test } from "node:test";
import jwt from "jsonwebtoken";
import { createAccessToken, verifyAccessToken } from "../src/modules/user/jwt";

test("access tokens verify to their signed user identity", () => {
  process.env.JWT_SECRET = "jwt-unit-test-secret-that-is-at-least-32-bytes";

  const token = createAccessToken({ id: 42, email: "user@example.test" });

  assert.deepEqual(verifyAccessToken(token), {
    id: 42,
    email: "user@example.test",
  });
});

test("invalid and expired access tokens are rejected", () => {
  process.env.JWT_SECRET = "jwt-unit-test-secret-that-is-at-least-32-bytes";

  assert.equal(verifyAccessToken("not-a-jwt"), null);

  const expiredToken = jwt.sign(
    { email: "user@example.test" },
    process.env.JWT_SECRET,
    {
      subject: "42",
      issuer: "trading-journal-api",
      expiresIn: -1,
      algorithm: "HS256",
    }
  );

  assert.equal(verifyAccessToken(expiredToken), null);
});
