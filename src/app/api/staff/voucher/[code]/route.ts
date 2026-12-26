import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";
import { resolveEffectiveVoucherStatus } from "@/lib/domain/voucher";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER", "CASHIER"]);
    const { code } = await context.params;
    const voucher = await prisma.voucher.findUnique({
      where: { code: code.trim().toUpperCase() },
      include: {
        guest: { select: { fullName: true, phoneMasked: true } }, // Never leak full phone to cashier!
        outlet: { select: { name: true, id: true } },
        voucherRule: true,
        redemption: {
          select: {
            posInvoiceNumber: true,
            billAmountPaise: true,
            discountAppliedPaise: true,
            createdAt: true,
          },
        },
      },
    });

    if (!voucher) {
      return NextResponse.json({ error: "Voucher code not found." }, { status: 404 });
    }
    if (user.role !== "SUPER_ADMIN" && voucher.tenantId !== user.tenantId) {
      return NextResponse.json({ error: "Voucher belongs to another venue." }, { status: 403 });
    }

    const effectiveStatus = resolveEffectiveVoucherStatus(voucher);
    return NextResponse.json({
      voucher: {
        id: voucher.id,
        code: voucher.code,
        status: effectiveStatus,
        activatesAt: voucher.activatesAt,
        expiresAt: voucher.expiresAt,
        guestName: voucher.guest.fullName,
        guestPhoneMasked: voucher.guest.phoneMasked,
        outletName: voucher.outlet.name,
        outletId: voucher.outlet.id,
        rule: {
          name: voucher.voucherRule.name,
          rewardType: voucher.voucherRule.rewardType,
          discountValue: voucher.voucherRule.discountValue,
          minBillPaise: voucher.voucherRule.minBillPaise,
          maxDiscountPaise: voucher.voucherRule.maxDiscountPaise,
          exclusionsText: voucher.voucherRule.exclusionsText,
          validStartTime: voucher.voucherRule.validStartTime,
          validEndTime: voucher.voucherRule.validEndTime,
        },
        redemption: voucher.redemption,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
