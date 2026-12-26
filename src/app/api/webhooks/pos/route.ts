import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { mapPosPayload } from "@/lib/adapters/pos";
import { verifyHmacSignature } from "@/lib/webhooks";
import { getEnv } from "@/env";
import { classifyRfmSegment } from "@/lib/domain/rfm";

export async function POST(req: Request) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-pos-signature");
  if (!verifyHmacSignature(rawBody, sig, getEnv().POS_WEBHOOK_SECRET)) {
    return NextResponse.json({ error: "Invalid POS webhook signature" }, { status: 401 });
  }

  try {
    const body = JSON.parse(rawBody) as Record<string, unknown>;
    const outletSlug = typeof body.outletSlug === "string" ? body.outletSlug : undefined;
    const outletId = typeof body.outletId === "string" ? body.outletId : undefined;
    const outlet = outletId
      ? await prisma.outlet.findUnique({ where: { id: outletId } })
      : outletSlug
        ? await prisma.outlet.findUnique({ where: { slug: outletSlug } })
        : null;

    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const mapped = mapPosPayload(body);
    if (!mapped) return NextResponse.json({ error: "Unrecognized POS payload" }, { status: 400 });

    const event = await prisma.posSyncEvent.upsert({
      where: {
        outletId_externalBillId: {
          outletId: outlet.id,
          externalBillId: mapped.externalBillId,
        },
      },
      update: {},
      create: {
        tenantId: outlet.tenantId,
        outletId: outlet.id,
        externalBillId: mapped.externalBillId,
        guestPhone: mapped.guestPhoneE164,
        amountPaise: mapped.amountPaise,
        payload: mapped.raw as object,
        processedAt: new Date(),
      },
    });

    if (mapped.guestPhoneE164) {
      const guest = await prisma.guest.findUnique({
        where: {
          tenantId_phoneE164: { tenantId: outlet.tenantId, phoneE164: mapped.guestPhoneE164 },
        },
      });
      if (guest) {
        const nextVisits = guest.totalVisits + 1;
        const nextSpend = guest.lifetimeSpendPaise + mapped.amountPaise;
        const now = new Date();
        await prisma.guest.update({
          where: { id: guest.id },
          data: {
            totalVisits: nextVisits,
            lifetimeSpendPaise: nextSpend,
            lastVisitAt: now,
            rfmSegment: classifyRfmSegment({
              totalVisits: nextVisits,
              lifetimeSpendPaise: nextSpend,
              lastVisitAt: now,
            }),
          },
        });
      }
    }

    return NextResponse.json({ ok: true, eventId: event.id });
  } catch {
    return NextResponse.json({ error: "POS sync failed" }, { status: 500 });
  }
}
