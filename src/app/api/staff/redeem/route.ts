import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, logAudit, requireAuth, verifyPin } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  calculateVoucherDiscount,
  checkVoucherEligibility,
  resolveEffectiveVoucherStatus,
} from "@/lib/domain/voucher";
import { classifyRfmSegment } from "@/lib/domain/rfm";

const redeemSchema = z.object({
  code: z.string().trim().min(3).max(32),
  billAmountRupees: z.coerce.number().positive("Bill amount must be greater than ₹0"),
  posInvoiceNumber: z.string().trim().min(1, "POS Invoice number is required").max(50),
  pin: z.string().regex(/^\d{4}$/, "Enter a 4-digit staff PIN"),
  notes: z.string().max(300).optional(),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`redeem:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many redemption attempts. Wait a minute." }, { status: 429 });
  }

  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER", "CASHIER"]);
    const body = await req.json();
    const parsed = redeemSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid redemption details" },
        { status: 400 }
      );
    }

    const code = parsed.data.code.toUpperCase();
    const billAmountPaise = Math.round(parsed.data.billAmountRupees * 100);

    // Fetch voucher & verify tenant scope
    const voucher = await prisma.voucher.findUnique({
      where: { code },
      include: { voucherRule: true, guest: true },
    });
    if (!voucher) {
      return NextResponse.json({ error: "Voucher code not found." }, { status: 404 });
    }
    if (user.role !== "SUPER_ADMIN" && voucher.tenantId !== user.tenantId) {
      return NextResponse.json({ error: "Forbidden: cross-tenant voucher." }, { status: 403 });
    }

    // Verify 4-digit Staff PIN against active staff profiles for the outlet
    const staffList = await prisma.staffProfile.findMany({
      where: { outletId: voucher.outletId, active: true },
    });
    let matchedStaff = null;
    for (const s of staffList) {
      if (await verifyPin(parsed.data.pin, s.pinHash)) {
        matchedStaff = s;
        break;
      }
    }
    if (!matchedStaff) {
      return NextResponse.json({ error: "Invalid 4-digit staff PIN." }, { status: 401 });
    }

    // Validate eligibility rules server-side
    const now = new Date();
    const effectiveStatus = resolveEffectiveVoucherStatus(voucher, now);
    const check = checkVoucherEligibility({
      status: effectiveStatus,
      activatesAt: voucher.activatesAt,
      expiresAt: voucher.expiresAt,
      minBillPaise: voucher.voucherRule.minBillPaise,
      billAmountPaise,
      validDaysOfWeek: voucher.voucherRule.validDaysOfWeek,
      validStartTime: voucher.voucherRule.validStartTime,
      validEndTime: voucher.voucherRule.validEndTime,
      canOverrideMinBill: matchedStaff.canOverrideMinBill,
      now,
    });
    if (!check.eligible) {
      return NextResponse.json({ error: check.reason }, { status: 400 });
    }

    const { discountAppliedPaise, netPayablePaise } = calculateVoucherDiscount({
      rewardType: voucher.voucherRule.rewardType,
      discountValue: voucher.voucherRule.discountValue,
      maxDiscountPaise: voucher.voucherRule.maxDiscountPaise,
      billAmountPaise,
    });

    // ATOMIC TRANSACTION — prevents double redemption under concurrent cashier submits!
    const redemption = await prisma.$transaction(async (tx) => {
      const updated = await tx.voucher.updateMany({
        where: {
          id: voucher.id,
          status: { in: ["ACTIVE", "LOCKED"] }, // conditional atomic check
          activatesAt: { lte: now },
          expiresAt: { gte: now },
        },
        data: {
          status: "REDEEMED",
          redeemedAt: now,
        },
      });

      if (updated.count === 0) {
        throw new Error("CONCURRENT_REDEMPTION");
      }

      const createdRedemption = await tx.redemption.create({
        data: {
          voucherId: voucher.id,
          outletId: voucher.outletId,
          staffProfileId: matchedStaff.id,
          billAmountPaise,
          discountAppliedPaise,
          netPayablePaise,
          posInvoiceNumber: parsed.data.posInvoiceNumber,
          verificationMethod: "PIN",
          notes: parsed.data.notes ?? null,
        },
      });

      const nextVisits = voucher.guest.totalVisits + 1;
      const nextSpend = voucher.guest.lifetimeSpendPaise + netPayablePaise;
      await tx.guest.update({
        where: { id: voucher.guestId },
        data: {
          totalVisits: nextVisits,
          lifetimeSpendPaise: nextSpend,
          lastVisitAt: now,
          rfmSegment: classifyRfmSegment({
            totalVisits: nextVisits,
            lifetimeSpendPaise: nextSpend,
            lastVisitAt: now,
            now,
          }),
        },
      });

      return createdRedemption;
    });

    await logAudit({
      tenantId: voucher.tenantId,
      actorId: user.id,
      action: "VOUCHER_REDEEMED",
      entityType: "Voucher",
      entityId: voucher.id,
      metadata: {
        code: voucher.code,
        staffCode: matchedStaff.staffCode,
        posInvoiceNumber: parsed.data.posInvoiceNumber,
        discountAppliedPaise,
      },
      ip,
    });

    return NextResponse.json({
      ok: true,
      redemption: {
        id: redemption.id,
        voucherCode: voucher.code,
        staffName: matchedStaff.name,
        billAmountPaise,
        discountAppliedPaise,
        netPayablePaise,
        posInvoiceNumber: parsed.data.posInvoiceNumber,
        redeemedAt: redemption.createdAt,
      },
    });
  } catch (err) {
    if (err instanceof Error && err.message === "CONCURRENT_REDEMPTION") {
      return NextResponse.json(
        { error: "This voucher was already redeemed or is still time-locked." },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
