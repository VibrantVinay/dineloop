import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";
import { runDailyAutomationJob } from "@/lib/jobs/daily";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const rules = await prisma.automationRule.findMany({
      where: { tenantId },
      include: { template: { select: { name: true, bodyText: true } }, voucherRule: { select: { name: true } } },
      orderBy: { triggerType: "asc" },
    });
    const jobs = await prisma.jobRunLog.findMany({ orderBy: { startedAt: "desc" }, take: 8 });
    return NextResponse.json({ rules, jobs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { id: string; active: boolean; sendTimeIst?: string };
    const existing = await prisma.automationRule.findFirst({ where: { id: body.id, tenantId } });
    if (!existing) return NextResponse.json({ error: "Rule not found" }, { status: 404 });
    const updated = await prisma.automationRule.update({
      where: { id: existing.id },
      data: {
        active: Boolean(body.active),
        sendTimeIst: body.sendTimeIst ?? existing.sendTimeIst,
      },
    });
    return NextResponse.json({ rule: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const summary = await runDailyAutomationJob();
    return NextResponse.json({ ok: true, summary });
  } catch (err) {
    return handleApiError(err);
  }
}
