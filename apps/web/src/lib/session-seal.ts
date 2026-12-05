import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Authenticated encryption (AES-256-GCM) for small server-only values kept in httpOnly cookies:
// the browser can neither read the access token nor forge or alter a session.
const VERSION = "v1";
export const MIN_SECRET_LENGTH = 32;

function keyFrom(secret: string): Buffer {
  if (secret.length < MIN_SECRET_LENGTH) throw new Error("Session secret too short");
  return createHash("sha256").update(secret, "utf8").digest();
}

export function seal(value: unknown, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFrom(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), body.toString("base64url"), cipher.getAuthTag().toString("base64url")].join(".");
}

/** Returns null for anything tampered, truncated, sealed with another secret or not JSON. */
export function unseal(sealed: string | undefined, secret: string): unknown {
  if (!sealed) return null;
  const parts = sealed.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) return null;
  try {
    const [, iv, body, tag] = parts;
    const decipher = createDecipheriv("aes-256-gcm", keyFrom(secret), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    const plain = Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
    return JSON.parse(plain);
  } catch {
    return null;
  }
}
