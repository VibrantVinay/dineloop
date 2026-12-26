import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const reqSchema = z.object({
  outletSlug: z.string(),
  roomNumber: z.string().optional(),
  type: z.enum([
    "HOUSEKEEPING",
    "LAUNDRY",
    "MAINTENANCE",
    "CONCIERGE",
    "LATE_CHECKOUT",
    "SPA",
    "BANQUET_LEAD",
  ]),
  guestName: z.string().max(80).optional(),
  guestPhone: z.string().max(24).optional(),
  message: z.string().trim().min(3).max(600),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = reqSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please provide request details." }, { status: 400 });
    }
    const outlet = await prisma.outlet.findUnique({ where: { slug: parsed.data.outletSlug } });
    if (!outlet) return NextResponse.json({ error: "Property not found" }, { status: 404 });

    const room = parsed.data.roomNumber
      ? await prisma.hotelRoom.findUnique({
          where: {
            outletId_roomNumber: { outletId: outlet.id, roomNumber: parsed.data.roomNumber },
          },
        })
      : null;

    const created = await prisma.serviceRequest.create({
      data: {
        outletId: outlet.id,
        roomId: room?.id ?? null,
        roomLabel: parsed.data.roomNumber ?? null,
        type: parsed.data.type,
        guestName: parsed.data.guestName ?? null,
        guestPhone: parsed.data.guestPhone ?? null,
        message: parsed.data.message,
        status: "NEW",
      },
    });
    return NextResponse.json({ ok: true, request: created });
  } catch {
    return NextResponse.json({ error: "Failed to submit request" }, { status: 500 });
  }
}
