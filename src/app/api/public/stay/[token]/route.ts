import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";

const checkInSchema = z.object({
  idDocType: z.string().min(2).max(40),
  idRefLast4: z.string().min(2).max(40),
  nationality: z.string().min(2).max(60),
  grcSignatureData: z.string().min(10).max(100000),
  upsellSelections: z.array(z.string()).default([]),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const checkIn = await prisma.preArrivalCheckIn.findUnique({
    where: { bookingToken: token },
    include: { outlet: { select: { name: true, city: true, breakfastTimings: true } } },
  });
  if (!checkIn) return NextResponse.json({ error: "Booking not found" }, { status: 404 });
  return NextResponse.json({
    checkIn: {
      bookingToken: checkIn.bookingToken,
      bookingRef: checkIn.bookingRef,
      guestName: checkIn.guestName,
      checkInDate: checkIn.checkInDate,
      roomCategory: checkIn.roomCategory,
      nationality: checkIn.nationality,
      cFormRequired: checkIn.cFormRequired,
      upsellSelections: checkIn.upsellSelections,
      status: checkIn.status,
      grcSignedAt: checkIn.grcSignedAt,
      outlet: checkIn.outlet,
    },
  });
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  try {
    const body = await req.json();
    const parsed = checkInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please complete all check-in fields and signature." }, { status: 400 });
    }
    const existing = await prisma.preArrivalCheckIn.findUnique({ where: { bookingToken: token } });
    if (!existing) return NextResponse.json({ error: "Booking not found" }, { status: 404 });

    const isForeign = parsed.data.nationality.trim().toLowerCase() !== "indian";
    await prisma.preArrivalCheckIn.update({
      where: { id: existing.id },
      data: {
        idDocType: parsed.data.idDocType,
        idDocUrlEncrypted: encryptSecret(`${parsed.data.idDocType}:${parsed.data.idRefLast4}`),
        nationality: parsed.data.nationality,
        cFormRequired: isForeign,
        grcSignatureData: parsed.data.grcSignatureData,
        grcSignedAt: new Date(),
        upsellSelections: parsed.data.upsellSelections,
        status: "SUBMITTED",
      },
    });
    return NextResponse.json({ ok: true, cFormRequired: isForeign });
  } catch {
    return NextResponse.json({ error: "Could not complete pre-arrival check-in" }, { status: 500 });
  }
}
