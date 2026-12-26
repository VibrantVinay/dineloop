import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";
import { buildWhatsAppDeepLink } from "@/lib/adapters/messaging";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const logs = await prisma.messageLog.findMany({
      where: { tenantId },
      include: { guest: { select: { fullName: true, phoneE164: true, optedInPromo: true } } },
      orderBy: { createdAt: "desc" },
      take: 60,
    });

    const enriched = logs.map((l) => ({
      ...l,
      whatsAppDeepLink: l.guest?.phoneE164
        ? buildWhatsAppDeepLink(l.guest.phoneE164, l.renderedBody)
        : null,
      guestName: l.guest?.fullName ?? "Guest",
      guestOptedIn: l.guest?.optedInPromo ?? false,
    }));

    return NextResponse.json({ messages: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { id: string; status: "DELIVERED" | "READ" | "FAILED" };
    const existing = await prisma.messageLog.findFirst({ where: { id: body.id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Message not found" }, { status: 404 });
    const updated = await prisma.messageLog.update({
      where: { id: existing.id },
      data: { status: body.status },
    });
    return NextResponse.json({ message: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { guestId: string };
    const guest = await prisma.guest.findFirst({ where: { id: body.guestId, tenantId } });
    if (!guest) return NextResponse.json({ error: "Guest not found" }, { status: 404 });
    await prisma.guest.update({ where: { id: guest.id }, data: { optedInPromo: false } });
    await prisma.consentLog.create({
      data: {
        tenantId,
        guestId: guest.id,
        channel: "WHATSAPP",
        consentType: "PROMO_MARKETING",
        granted: false,
        consentTextVersion: "sandbox-stop-sim",
        exactTextSnapshot: "Simulated STOP reply from Sandbox Inbox",
        withdrawnAt: new Date(),
      },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
