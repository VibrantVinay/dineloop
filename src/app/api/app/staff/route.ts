import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPin, logAudit, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [staff, outlets] = await Promise.all([
      prisma.staffProfile.findMany({
        where: { outlet: { tenantId } },
        select: {
          id: true,
          name: true,
          staffCode: true,
          roleLabel: true,
          upiId: true,
          canOverrideMinBill: true,
          active: true,
          outlet: { select: { name: true, id: true } },
          _count: { select: { redemptions: true, qrCodes: true } },
          qrCodes: { select: { signupCount: true, scanCount: true } },
        },
        orderBy: { name: "asc" },
      }),
      prisma.outlet.findMany({ where: { tenantId }, select: { id: true, name: true } }),
    ]);

    const enriched = staff.map((s) => ({
      ...s,
      totalQrSignups: s.qrCodes.reduce((sum, q) => sum + q.signupCount, 0),
    }));

    return NextResponse.json({ staff: enriched, outlets });
  } catch (err) {
    return handleApiError(err);
  }
}

const createStaffSchema = z.object({
  outletId: z.string(),
  name: z.string().min(2).max(80),
  staffCode: z.string().min(2).max(20),
  roleLabel: z.string().default("Cashier"),
  pin: z.string().regex(/^\d{4}$/),
  upiId: z.string().optional(),
  canOverrideMinBill: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Enter valid staff details & 4-digit PIN." }, { status: 400 });

    const outlet = await prisma.outlet.findFirst({ where: { id: parsed.data.outletId, tenantId } });
    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const pinHash = await hashPin(parsed.data.pin);
    const created = await prisma.staffProfile.create({
      data: {
        outletId: outlet.id,
        name: parsed.data.name,
        staffCode: parsed.data.staffCode.toUpperCase(),
        roleLabel: parsed.data.roleLabel,
        pinHash,
        upiId: parsed.data.upiId || null,
        canOverrideMinBill: parsed.data.canOverrideMinBill,
      },
      select: { id: true, name: true, staffCode: true, roleLabel: true },
    });
    return NextResponse.json({ staff: created });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { id: string; newPin: string };
    if (!/^\d{4}$/.test(body.newPin || "")) {
      return NextResponse.json({ error: "PIN must be 4 digits." }, { status: 400 });
    }
    const existing = await prisma.staffProfile.findUnique({
      where: { id: body.id },
      include: { outlet: true },
    });
    if (!existing || existing.outlet.tenantId !== tenantId) {
      return NextResponse.json({ error: "Staff not found" }, { status: 404 });
    }
    await prisma.staffProfile.update({
      where: { id: existing.id },
      data: { pinHash: await hashPin(body.newPin) },
    });
    await logAudit({
      tenantId,
      actorId: user.id,
      action: "STAFF_PIN_RESET",
      entityType: "StaffProfile",
      entityId: existing.id,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
