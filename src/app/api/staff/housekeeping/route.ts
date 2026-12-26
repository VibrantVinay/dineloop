import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth([
      "SUPER_ADMIN",
      "TENANT_OWNER",
      "OUTLET_MANAGER",
      "HOUSEKEEPING",
    ]);
    const whereOutlet =
      user.role === "SUPER_ADMIN"
        ? {}
        : { outlet: { tenantId: user.tenantId ?? "__none__" } };
    const requests = await prisma.serviceRequest.findMany({
      where: whereOutlet,
      include: { outlet: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    });
    return NextResponse.json({ requests });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  id: z.string(),
  status: z.enum(["NEW", "ASSIGNED", "IN_PROGRESS", "DONE", "CANCELLED"]),
  assignedTo: z.string().max(80).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth([
      "SUPER_ADMIN",
      "TENANT_OWNER",
      "OUTLET_MANAGER",
      "HOUSEKEEPING",
    ]);
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid update" }, { status: 400 });

    const existing = await prisma.serviceRequest.findUnique({
      where: { id: parsed.data.id },
      include: { outlet: true },
    });
    if (!existing) return NextResponse.json({ error: "Ticket not found" }, { status: 404 });
    if (user.role !== "SUPER_ADMIN" && existing.outlet.tenantId !== user.tenantId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const updated = await prisma.serviceRequest.update({
      where: { id: existing.id },
      data: {
        status: parsed.data.status,
        assignedTo: parsed.data.assignedTo ?? existing.assignedTo,
      },
    });
    return NextResponse.json({ request: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
