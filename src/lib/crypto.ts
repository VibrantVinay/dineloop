import crypto from "crypto";
import { getEnv } from "@/env";

function getKeyBuffer(): Buffer {
  const envKey = getEnv().ENCRYPTION_KEY;
  if (envKey && /^[0-9a-fA-F]{64}$/.test(envKey)) {
    return Buffer.from(envKey, "hex");
  }
  // Deterministic fallback hash derived from session secret for dev/preview
  return crypto.createHash("sha256").update(getEnv().SESSION_SECRET).digest();
}

export function encryptSecret(plainText: string): string {
  const key = getKeyBuffer();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${authTag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(cipherText: string | null | undefined): string | null {
  if (!cipherText) return null;
  const parts = cipherText.split(":");
  if (parts.length !== 3) return null;
  try {
    const key = getKeyBuffer();
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      key,
      Buffer.from(ivHex, "hex")
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hashIp(ip: string | null | undefined): string {
  const raw = ip || "unknown";
  return sha256Hex(`ip:${raw}:${getEnv().SESSION_SECRET}`).slice(0, 24);
}

/**
 * Normalizes Indian (+91 default) or international E.164 phone numbers.
 * Returns null if invalid.
 */
export function normalizePhoneE164(input: string): string | null {
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(cleaned)) {
    return cleaned;
  }
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `+91${digits}`;
  }
  if (digits.length === 11 && digits.startsWith("0") && /^0[6-9]\d{9}$/.test(digits)) {
    return `+91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91") && /^91[6-9]\d{9}$/.test(digits)) {
    return `+${digits}`;
  }
  return null;
}

export function maskPhone(phoneE164: string): string {
  if (!phoneE164) return "";
  if (phoneE164.startsWith("+91") && phoneE164.length === 13) {
    const local = phoneE164.slice(3);
    return `+91 ${local.slice(0, 5)} ••${local.slice(7)}`;
  }
  const last3 = phoneE164.slice(-3);
  const prefix = phoneE164.slice(0, Math.min(5, phoneE164.length - 4));
  return `${prefix} •••• ${last3}`;
}
