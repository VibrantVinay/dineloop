import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const feedbacks = await prisma.feedbackResponse.findMany({
      where: { tenantId },
      include: {
        outlet: { select: { name: true, googleReviewUrl: true } },
        guest: { select: { fullName: true, phoneMasked: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    const avgRating =
      feedbacks.length > 0
        ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1)
        : "0.0";
    return NextResponse.json({ feedbacks, avgRating });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as {
      id: string;
      status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
      managerNote?: string;
    };
    const existing = await prisma.feedbackResponse.findFirst({ where: { id: body.id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Feedback not found" }, { status: 404 });
    const updated = await prisma.feedbackResponse.update({
      where: { id: existing.id },
      data: {
        status: body.status,
        managerNote: body.managerNote ?? existing.managerNote,
        resolvedAt: body.status === "RESOLVED" ? new Date() : null,
      },
    });
    return NextResponse.json({ feedback: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
