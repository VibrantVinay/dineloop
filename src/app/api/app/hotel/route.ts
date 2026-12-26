import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [outlets, rooms, checkIns, requests] = await Promise.all([
      prisma.outlet.findMany({ where: { tenantId }, select: { id: true, name: true, slug: true } }),
      prisma.hotelRoom.findMany({
        where: { outlet: { tenantId } },
        include: { outlet: { select: { slug: true, name: true } } },
        orderBy: { roomNumber: "asc" },
      }),
      prisma.preArrivalCheckIn.findMany({
        where: { outlet: { tenantId } },
        orderBy: { checkInDate: "asc" },
      }),
      prisma.serviceRequest.findMany({
        where: { outlet: { tenantId } },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);
    return NextResponse.json({ outlets, rooms, checkIns, requests });
  } catch (err) {
    return handleApiError(err);
  }
}

const roomSchema = z.object({
  outletId: z.string(),
  roomNumber: z.string().min(1).max(20),
  category: z.string().min(2).max(50),
  floor: z.string().default("1"),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = roomSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid room details" }, { status: 400 });

    const outlet = await prisma.outlet.findFirst({ where: { id: parsed.data.outletId, tenantId } });
    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const slug = `RM-${outlet.slug.slice(0, 4).toUpperCase()}-${parsed.data.roomNumber}`;
    const room = await prisma.hotelRoom.create({
      data: {
        outletId: outlet.id,
        roomNumber: parsed.data.roomNumber,
        category: parsed.data.category,
        floor: parsed.data.floor,
        qrCodeSlug: slug,
      },
    });
    await prisma.qrCode.upsert({
      where: { code: slug },
      update: {},
      create: {
        tenantId,
        outletId: outlet.id,
        code: slug,
        placementType: "IN_ROOM",
        label: `Room ${parsed.data.roomNumber} — ${parsed.data.category}`,
        roomNumber: parsed.data.roomNumber,
        targetUrl: `/h/${outlet.slug}/${parsed.data.roomNumber}`,
      },
    });
    return NextResponse.json({ room });
  } catch (err) {
    return handleApiError(err);
  }
}
