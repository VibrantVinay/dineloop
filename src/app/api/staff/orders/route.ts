import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER", "CASHIER"]);
    const whereOutlet =
      user.role === "SUPER_ADMIN"
        ? {}
        : { outlet: { tenantId: user.tenantId ?? "__none__" } };

    const [orders, waitlist] = await Promise.all([
      prisma.directOrder.findMany({
        where: whereOutlet,
        include: { items: true, outlet: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
      prisma.waitlistEntry.findMany({
        where: whereOutlet,
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    ]);

    return NextResponse.json({ orders, waitlist });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  kind: z.enum(["order", "waitlist"]),
  id: z.string(),
  status: z.string(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER", "CASHIER"]);
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

    if (parsed.data.kind === "order") {
      const existing = await prisma.directOrder.findUnique({
        where: { id: parsed.data.id },
        include: { outlet: true },
      });
      if (!existing) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      if (user.role !== "SUPER_ADMIN" && existing.outlet.tenantId !== user.tenantId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const updated = await prisma.directOrder.update({
        where: { id: existing.id },
        data: { status: parsed.data.status as never },
      });
      return NextResponse.json({ order: updated });
    } else {
      const existing = await prisma.waitlistEntry.findUnique({
        where: { id: parsed.data.id },
        include: { outlet: true },
      });
      if (!existing) return NextResponse.json({ error: "Waitlist entry not found" }, { status: 404 });
      if (user.role !== "SUPER_ADMIN" && existing.outlet.tenantId !== user.tenantId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const updated = await prisma.waitlistEntry.update({
        where: { id: existing.id },
        data: { status: parsed.data.status as never },
      });
      return NextResponse.json({ waitlistEntry: updated });
    }
  } catch (err) {
    return handleApiError(err);
  }
}
