import { randomBytes, scrypt, timingSafeEqual } from "crypto";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LEN = 64;
const SALT_BYTES = 16;

function scryptAsync(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      KEY_LEN,
      { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P },
      (err, derivedKey) => {
        if (err) reject(err);
        else resolve(derivedKey);
      }
    );
  });
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  reason?: string;
} {
  if (typeof password !== "string" || password.length < 10) {
    return { valid: false, reason: "Password must be at least 10 characters long." };
  }
  if (password.length > 128) {
    return { valid: false, reason: "Password must be 128 characters or fewer." };
  }
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  if (!hasUpper || !hasLower || !hasDigit) {
    return {
      valid: false,
      reason: "Password must include uppercase, lowercase, and at least one number.",
    };
  }
  return { valid: true };
}

/**
 * Format: scrypt$N$r$p$saltHex$derivedKeyHex
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const derived = await scryptAsync(password, salt);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash using timingSafeEqual.
 * Safely returns false for any malformed or corrupted hash string.
 */
export async function verifyPassword(
  password: string,
  storedHash: string
): Promise<boolean> {
  try {
    if (!password || typeof storedHash !== "string") return false;
    const parts = storedHash.split("$");
    if (parts.length !== 6) return false;
    const [alg, nStr, rStr, pStr, saltHex, keyHex] = parts;
    if (alg !== "scrypt") return false;

    const n = Number(nStr);
    const r = Number(rStr);
    const p = Number(pStr);
    if (!Number.isInteger(n) || !Number.isInteger(r) || !Number.isInteger(p)) {
      return false;
    }
    if (n !== SCRYPT_N || r !== SCRYPT_R || p !== SCRYPT_P) {
      return false;
    }
    if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(keyHex)) {
      return false;
    }

    const salt = Buffer.from(saltHex, "hex");
    const expectedKey = Buffer.from(keyHex, "hex");
    if (salt.length !== SALT_BYTES || expectedKey.length !== KEY_LEN) {
      return false;
    }

    const derived = await scryptAsync(password, salt);
    if (derived.length !== expectedKey.length) return false;
    return timingSafeEqual(derived, expectedKey);
  } catch {
    return false;
  }
}
