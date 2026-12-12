import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  validatePasswordStrength,
  verifyPassword,
} from "../../src/lib/security/password";

test("Password hashing: verifies correct password and rejects incorrect password", async () => {
  const hash = await hashPassword("RenderSure!Test2026");
  assert.equal(await verifyPassword("RenderSure!Test2026", hash), true);
  assert.equal(await verifyPassword("WrongPassword!2026", hash), false);
});

test("Password hashing: uses unique random salts for identical passwords", async () => {
  const h1 = await hashPassword("Identical!Pass2026");
  const h2 = await hashPassword("Identical!Pass2026");
  assert.notEqual(h1, h2);
  assert.equal(await verifyPassword("Identical!Pass2026", h1), true);
  assert.equal(await verifyPassword("Identical!Pass2026", h2), true);
});

test("Password hashing: safely rejects malformed stored hashes without throwing", async () => {
  assert.equal(await verifyPassword("RenderSure!Test2026", ""), false);
  assert.equal(await verifyPassword("RenderSure!Test2026", "not-a-valid-hash"), false);
  assert.equal(await verifyPassword("RenderSure!Test2026", "scrypt$16384$8$1$short$short"), false);
  assert.equal(await verifyPassword("RenderSure!Test2026", "bcrypt$16384$8$1$00$00"), false);
});

test("Password strength validation enforces complexity rules", () => {
  assert.equal(validatePasswordStrength("short").valid, false);
  assert.equal(validatePasswordStrength("alllowercase123").valid, false);
  assert.equal(validatePasswordStrength("NoDigitsHereAtAll").valid, false);
  assert.equal(validatePasswordStrength("StrongPass!2026").valid, true);
});
