import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, logAudit, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [rules, vouchers, stampPrograms, giftCards, referrals, loyaltyAccounts] = await Promise.all([
      prisma.voucherRule.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" } }),
      prisma.voucher.findMany({
        where: { tenantId },
        include: {
          guest: { select: { fullName: true, phoneMasked: true } },
          voucherRule: { select: { name: true, discountValue: true, rewardType: true } },
          redemption: { select: { billAmountPaise: true, discountAppliedPaise: true, posInvoiceNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.stampCardProgram.findMany({
        where: { tenantId },
        include: { _count: { select: { progress: true } } },
      }),
      prisma.giftCard.findMany({ where: { tenantId }, orderBy: { createdAt: "desc" } }),
      prisma.referral.findMany({
        where: { tenantId },
        include: {
          referrerGuest: { select: { fullName: true } },
          referredGuest: { select: { fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.loyaltyAccount.findMany({
        where: { tenantId },
        include: { guest: { select: { fullName: true, phoneMasked: true } } },
        orderBy: { lifetimePts: "desc" },
        take: 25,
      }),
    ]);

    return NextResponse.json({
      rules,
      vouchers,
      stampPrograms,
      giftCards,
      referrals,
      loyaltyAccounts,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const ruleSchema = z.object({
  name: z.string().min(2).max(80),
  rewardType: z.enum(["PERCENT_OFF", "FLAT_OFF", "FREE_ITEM", "BOGO"]),
  discountValue: z.coerce.number().int().min(1).max(10000),
  minBillRupees: z.coerce.number().min(0),
  maxDiscountRupees: z.coerce.number().min(0),
  nextVisitDelayHours: z.coerce.number().int().min(0).max(72),
  validityDays: z.coerce.number().int().min(1).max(365),
  exclusionsText: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = ruleSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid rule configuration" }, { status: 400 });

    const rule = await prisma.voucherRule.create({
      data: {
        tenantId,
        name: parsed.data.name,
        rewardType: parsed.data.rewardType,
        discountValue: parsed.data.discountValue,
        minBillPaise: Math.round(parsed.data.minBillRupees * 100),
        maxDiscountPaise: Math.round(parsed.data.maxDiscountRupees * 100),
        nextVisitDelayHours: parsed.data.nextVisitDelayHours,
        validityDays: parsed.data.validityDays,
        exclusionsText: parsed.data.exclusionsText ?? null,
      },
    });
    return NextResponse.json({ rule });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { voucherId: string; reason: string };
    const existing = await prisma.voucher.findFirst({ where: { id: body.voucherId, tenantId } });
    if (!existing) return NextResponse.json({ error: "Voucher not found" }, { status: 404 });
    if (existing.status === "REDEEMED") {
      return NextResponse.json({ error: "Cannot void an already redeemed voucher" }, { status: 400 });
    }
    const updated = await prisma.voucher.update({
      where: { id: existing.id },
      data: { status: "VOID", voidReason: body.reason || "Voided by manager" },
    });
    await logAudit({
      tenantId,
      actorId: user.id,
      action: "VOUCHER_VOIDED",
      entityType: "Voucher",
      entityId: existing.id,
      metadata: { reason: body.reason },
    });
    return NextResponse.json({ voucher: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
