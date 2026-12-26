import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [qrCodes, redemptions, messageLogs, posSyncEvents, referrals] = await Promise.all([
      prisma.qrCode.findMany({ where: { tenantId }, orderBy: { signupCount: "desc" } }),
      prisma.redemption.findMany({ where: { voucher: { tenantId } } }),
      prisma.messageLog.findMany({ where: { tenantId }, select: { estimatedCostPaise: true, status: true } }),
      prisma.posSyncEvent.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.referral.findMany({
        where: { tenantId },
        include: { referrerGuest: { select: { fullName: true } } },
      }),
    ]);

    const grossRepeatSales = Math.round(redemptions.reduce((s, r) => s + r.billAmountPaise, 0) / 100);
    const discountsGiven = Math.round(redemptions.reduce((s, r) => s + r.discountAppliedPaise, 0) / 100);
    const estFoodCost = Math.round(grossRepeatSales * 0.3);
    const messagingCost = Math.round(messageLogs.reduce((s, m) => s + m.estimatedCostPaise, 0) / 100);
    const netProfitImpact = Math.max(0, grossRepeatSales - discountsGiven - estFoodCost - messagingCost - 1999);

    const roiWaterfall = [
      { stage: "Repeat Sales", amount: grossRepeatSales },
      { stage: "Discounts", amount: -discountsGiven },
      { stage: "Est. COGS (30%)", amount: -estFoodCost },
      { stage: "Msgs + Plan", amount: -(messagingCost + 1999) },
      { stage: "Net Impact", amount: netProfitImpact },
    ];

    return NextResponse.json({
      sourceAttribution: qrCodes.map((q) => ({
        name: q.label,
        type: q.placementType,
        scans: q.scanCount,
        signups: q.signupCount,
        conversion: q.scanCount > 0 ? Math.round((q.signupCount / q.scanCount) * 100) : 0,
      })),
      roiWaterfall,
      posSyncEvents,
      referralCount: referrals.length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
