import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isStopKeyword } from "@/lib/domain/compliance";
import { normalizePhoneE164 } from "@/lib/crypto";
import { verifyHmacSignature } from "@/lib/webhooks";
import { getEnv } from "@/env";

const inboundSchema = z.object({
  from: z.string(),
  body: z.string(),
  tenantId: z.string().optional(),
});

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-hub-signature-256");
  if (!verifyHmacSignature(rawBody, sig, getEnv().META_APP_SECRET, "sha256=")) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  try {
    const json = JSON.parse(rawBody);
    const parsed = inboundSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }

    const phoneE164 = normalizePhoneE164(parsed.data.from);
    if (!phoneE164) return NextResponse.json({ ok: true, ignored: true });

    if (isStopKeyword(parsed.data.body)) {
      const whereClause = parsed.data.tenantId
        ? { tenantId: parsed.data.tenantId, phoneE164 }
        : { phoneE164 };

      const guests = await prisma.guest.findMany({ where: whereClause });
      for (const guest of guests) {
        await prisma.guest.update({
          where: { id: guest.id },
          data: { optedInPromo: false },
        });
        await prisma.consentLog.create({
          data: {
            tenantId: guest.tenantId,
            guestId: guest.id,
            channel: "WHATSAPP",
            consentType: "PROMO_MARKETING",
            granted: false,
            consentTextVersion: "stop-webhook-v1",
            exactTextSnapshot: `Inbound keyword opt-out: "${parsed.data.body.trim().toUpperCase()}"`,
            withdrawnAt: new Date(),
          },
        });
      }
      return NextResponse.json({ ok: true, optedOutCount: guests.length });
    }

    return NextResponse.json({ ok: true, action: "received" });
  } catch {
    return NextResponse.json({ error: "Webhook error" }, { status: 400 });
  }
}
