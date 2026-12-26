import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";
import { generateQrDataUrl } from "@/lib/qr";
import { BRAND } from "@/lib/brand";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [qrCodes, outlets, staff] = await Promise.all([
      prisma.qrCode.findMany({
        where: { tenantId },
        include: { outlet: { select: { name: true, slug: true } }, waiterStaff: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.outlet.findMany({ where: { tenantId }, select: { id: true, name: true, slug: true } }),
      prisma.staffProfile.findMany({ where: { outlet: { tenantId } }, select: { id: true, name: true } }),
    ]);

    const enriched = await Promise.all(
      qrCodes.map(async (q) => {
        const fullUrl = `${BRAND.appUrl}${q.targetUrl.startsWith("/") ? q.targetUrl : `/r/${q.code}`}`;
        const qrDataUrl = await generateQrDataUrl(fullUrl);
        return { ...q, fullUrl, qrDataUrl };
      })
    );

    return NextResponse.json({ qrCodes: enriched, outlets, staff });
  } catch (err) {
    return handleApiError(err);
  }
}

const createQrSchema = z.object({
  outletId: z.string(),
  label: z.string().trim().min(2).max(80),
  placementType: z.enum([
    "TABLE_TENT",
    "BILL_FOLDER",
    "COUNTER_POS",
    "TAKEAWAY_BAG",
    "IN_ROOM",
    "WAITER_TAG",
    "PARTNER_REFERRAL",
    "WIFI_PORTAL",
    "BANQUET",
    "EVENT",
  ]),
  partnerName: z.string().max(80).optional(),
  roomNumber: z.string().max(20).optional(),
  waiterStaffId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = createQrSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid QR details" }, { status: 400 });
    }

    const outlet = await prisma.outlet.findFirst({
      where: { id: parsed.data.outletId, tenantId },
    });
    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const code = `DL-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const targetUrl =
      parsed.data.placementType === "IN_ROOM" && parsed.data.roomNumber
        ? `/h/${outlet.slug}/${parsed.data.roomNumber}`
        : parsed.data.placementType === "WIFI_PORTAL"
          ? `/wifi/${outlet.slug}`
          : `/r/${code}`;

    const created = await prisma.qrCode.create({
      data: {
        tenantId,
        outletId: outlet.id,
        code,
        placementType: parsed.data.placementType,
        label: parsed.data.label,
        targetUrl,
        partnerName: parsed.data.partnerName || null,
        roomNumber: parsed.data.roomNumber || null,
        waiterStaffId: parsed.data.waiterStaffId || null,
      },
    });
    return NextResponse.json({ qrCode: created });
  } catch (err) {
    return handleApiError(err);
  }
}
