import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function getSecret(): string {
  const secret = process.env.AUTH_RECOVERY_COOKIE_SECRET;

  if (!secret || secret.length < 32) {
    throw new Error("AUTH_RECOVERY_COOKIE_SECRET is missing or too short");
  }

  return secret;
}

export function createRecoveryCookieValue(userId: string): string {
  const expiresAt = Math.floor(Date.now() / 1000) + 600;
  const payload = `${userId}.${expiresAt}`;

  const signature = createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");

  return `${payload}.${signature}`;
}

export function verifyRecoveryCookieValue(
  token: string | undefined,
  userId: string,
): boolean {
  if (!token || !userId) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [tokenUserId, expiryText, signature] = parts;
  const expiresAt = Number(expiryText);

  if (
    tokenUserId !== userId ||
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= Math.floor(Date.now() / 1000)
  ) {
    return false;
  }

  const payload = `${tokenUserId}.${expiryText}`;

  const expected = createHmac("sha256", getSecret())
    .update(payload)
    .digest();

  const received = Buffer.from(signature, "base64url");

  return (
    received.length === expected.length &&
    timingSafeEqual(received, expected)
  );
}