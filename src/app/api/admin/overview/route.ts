import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    await requireAuth(["SUPER_ADMIN"]);
    const [tenants, plans, rates, jobs] = await Promise.all([
      prisma.tenant.findMany({
        include: {
          plan: true,
          creditWallet: true,
          _count: { select: { outlets: true, guests: true, vouchers: true, messageLogs: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.subscriptionPlan.findMany({ orderBy: { sortOrder: "asc" } }),
      prisma.platformRateConfig.findMany({ orderBy: { channel: "asc" } }),
      prisma.jobRunLog.findMany({ orderBy: { startedAt: "desc" }, take: 15 }),
    ]);

    const mrrPaise = tenants
      .filter((t) => t.subscriptionStatus === "ACTIVE")
      .reduce((sum, t) => sum + t.plan.priceInrPaise, 0);

    return NextResponse.json({ tenants, plans, rates, jobs, mrrPaise });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN"]);
    const body = (await req.json()) as {
      action: "topup_credits" | "toggle_verification" | "update_rate";
      tenantId?: string;
      amountRupees?: number;
      field?: "dltVerified" | "metaVerified";
      value?: boolean;
      rateId?: string;
      ratePaiseExGst?: number;
    };

    if (body.action === "topup_credits" && body.tenantId && body.amountRupees) {
      const addPaise = Math.round(body.amountRupees * 100);
      await prisma.$transaction(async (tx) => {
        const wallet = await tx.creditWallet.upsert({
          where: { tenantId: body.tenantId! },
          create: { tenantId: body.tenantId!, balancePaise: addPaise },
          update: { balancePaise: { increment: addPaise } },
        });
        await tx.creditLedger.create({
          data: {
            tenantId: body.tenantId!,
            direction: "CREDIT",
            amountPaise: addPaise,
            balanceAfter: wallet.balancePaise,
            reason: `Admin credit top-up (₹${body.amountRupees})`,
            createdById: user.id,
          },
        });
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "toggle_verification" && body.tenantId && body.field) {
      await prisma.tenant.update({
        where: { id: body.tenantId },
        data: { [body.field]: Boolean(body.value) },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "update_rate" && body.rateId && body.ratePaiseExGst !== undefined) {
      await prisma.platformRateConfig.update({
        where: { id: body.rateId },
        data: { ratePaiseExGst: Math.max(1, Math.round(body.ratePaiseExGst)) },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Invalid admin action" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
