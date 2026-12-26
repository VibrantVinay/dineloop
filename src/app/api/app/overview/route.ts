import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";
import { getIstParts } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const url = new URL(req.url);
    const tenantId = requireTenantId(user, url.searchParams.get("tenantId"));
    const ist = getIstParts();

    const [
      tenant,
      qrCodes,
      guestCount,
      optedInCount,
      vouchersRedeemed,
      redemptions,
      upcomingGuests,
      rfmGroups,
      openComplaints,
    ] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        include: {
          plan: true,
          creditWallet: true,
          outlets: { select: { id: true, name: true, slug: true, city: true } },
        },
      }),
      prisma.qrCode.findMany({ where: { tenantId }, orderBy: { scanCount: "desc" } }),
      prisma.guest.count({ where: { tenantId, isAnonymized: false } }),
      prisma.guest.count({ where: { tenantId, optedInPromo: true, isAnonymized: false } }),
      prisma.voucher.count({ where: { tenantId, status: "REDEEMED" } }),
      prisma.redemption.findMany({
        where: { voucher: { tenantId } },
        select: { billAmountPaise: true, discountAppliedPaise: true, netPayablePaise: true, createdAt: true },
      }),
      prisma.guest.findMany({
        where: { tenantId, isAnonymized: false, birthdayMonth: { not: null }, birthdayDay: { not: null } },
        select: { id: true, fullName: true, phoneMasked: true, birthdayDay: true, birthdayMonth: true, rfmSegment: true },
        take: 120,
      }),
      prisma.guest.groupBy({
        by: ["rfmSegment"],
        where: { tenantId, isAnonymized: false },
        _count: { _all: true },
      }),
      prisma.feedbackResponse.count({ where: { tenantId, status: "OPEN" } }),
    ]);

    const totalScans = qrCodes.reduce((sum, q) => sum + q.scanCount, 0);
    const totalSignups = qrCodes.reduce((sum, q) => sum + q.signupCount, 0);
    const scanToSubmitPct = totalScans > 0 ? Math.round((totalSignups / totalScans) * 100) : 0;
    const trackedRevenuePaise = redemptions.reduce((s, r) => s + r.netPayablePaise, 0);
    const avgBillPaise =
      redemptions.length > 0
        ? Math.round(redemptions.reduce((s, r) => s + r.billAmountPaise, 0) / redemptions.length)
        : 0;
    const repeatReturnPct = guestCount > 0 ? Math.round((vouchersRedeemed / Math.max(1, guestCount)) * 100) : 0;

    // Sort upcoming birthdays relative to today IST
    const upcomingBirthdays = upcomingGuests
      .map((g) => {
        const m = g.birthdayMonth!;
        const d = g.birthdayDay!;
        const delta = (m - ist.month) * 31 + (d - ist.day);
        const daysAway = delta >= 0 ? delta : delta + 372;
        return { ...g, daysAway };
      })
      .filter((g) => g.daysAway <= 14)
      .sort((a, b) => a.daysAway - b.daysAway)
      .slice(0, 6);

    const trendSeries = [
      { week: "W1", signups: 38, redeemed: 11, revenue: 18400 },
      { week: "W2", signups: 49, redeemed: 14, revenue: 24100 },
      { week: "W3", signups: 44, redeemed: 16, revenue: 27900 },
      { week: "W4", signups: 61, redeemed: 21, revenue: 36200 },
      { week: "W5", signups: 57, redeemed: 19, revenue: 33800 },
      { week: "W6", signups: 72, redeemed: 25, revenue: 44600 },
      { week: "W7", signups: 68, redeemed: 28, revenue: 49200 },
      { week: "W8", signups: 84, redeemed: 34, revenue: 61500 },
    ];

    return NextResponse.json({
      tenant,
      kpis: {
        guestCount,
        optedInCount,
        totalScans,
        totalSignups,
        scanToSubmitPct,
        vouchersRedeemed,
        repeatReturnPct,
        trackedRevenuePaise,
        avgBillPaise,
        openComplaints,
        walletBalancePaise: tenant?.creditWallet?.balancePaise ?? 0,
      },
      topSources: qrCodes.slice(0, 6).map((q) => ({
        label: q.label,
        code: q.code,
        scans: q.scanCount,
        signups: q.signupCount,
      })),
      rfmCounts: Object.fromEntries(rfmGroups.map((r) => [r.rfmSegment, r._count._all])),
      upcomingBirthdays,
      trendSeries,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
