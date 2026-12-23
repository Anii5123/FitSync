import { afterEach, describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret } from "./crypto";

describe("AES-256-GCM crypto helper", () => {
  const original = process.env.TOKEN_ENCRYPTION_KEY;

  afterEach(() => {
    if (original === undefined) delete process.env.TOKEN_ENCRYPTION_KEY;
    else process.env.TOKEN_ENCRYPTION_KEY = original;
  });

  it("encrypts and decrypts secrets round-trip with 64-char hex key", () => {
    process.env.TOKEN_ENCRYPTION_KEY = "a".repeat(64);
    const token = "1//0g_sample_google_refresh_token_xyz";
    const encrypted = encryptSecret(token);
    expect(encrypted).not.toContain(token);
    expect(encrypted.split(".")).toHaveLength(3);
    expect(decryptSecret(encrypted)).toBe(token);
  });

  it("rejects tampered ciphertext", () => {
    process.env.TOKEN_ENCRYPTION_KEY = "b".repeat(64);
    const encrypted = encryptSecret("secret-value");
    const [iv, tag, cipher] = encrypted.split(".");
    const tampered = `${iv}.${tag}.${cipher.slice(0, -2)}AA`;
    expect(() => decryptSecret(tampered)).toThrow();
  });
});
