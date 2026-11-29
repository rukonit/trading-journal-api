import assert from "node:assert/strict";
import { test } from "node:test";
import bcrypt from "bcryptjs";
import { hashPassword } from "../src/modules/user/password";
import { createUserSchema } from "../src/modules/user/user.schema";

test("hashPassword stores a bcrypt hash that verifies the original password", async () => {
  const password = "123456";
  const hash = await hashPassword(password);

  assert.notEqual(hash, password);
  assert.match(hash, /^\$2[aby]\$12\$/);
  assert.equal(await bcrypt.compare(password, hash), true);
});

test("user creation requires a password", () => {
  const result = createUserSchema.safeParse({
    name: "Sample User",
    email: "sample@example.test",
  });

  assert.equal(result.success, false);
});
