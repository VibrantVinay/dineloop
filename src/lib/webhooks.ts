import crypto from "crypto";

export function verifyHmacSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string | undefined,
  prefix = ""
): boolean {
  if (!secret) return true; // Dev mode bypass when webhook secret is not configured
  if (!signatureHeader) return false;
  const expectedDigest = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const expected = prefix ? `${prefix}${expectedDigest}` : expectedDigest;
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
