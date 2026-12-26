import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveEffectiveVoucherStatus } from "@/lib/domain/voucher";
import { generateQrDataUrl } from "@/lib/qr";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  const rl = checkRateLimit(`voucher-view:${getClientIp(req)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  const { code } = await context.params;
  const voucher = await prisma.voucher.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      tenant: { select: { name: true, brandConfig: true } },
      outlet: { select: { name: true, slug: true, address: true, googleReviewUrl: true } },
      guest: { select: { fullName: true, phoneMasked: true } },
      voucherRule: true,
      redemption: {
        select: {
          billAmountPaise: true,
          discountAppliedPaise: true,
          netPayablePaise: true,
          posInvoiceNumber: true,
          createdAt: true,
        },
      },
    },
  });

  if (!voucher) {
    return NextResponse.json({ error: "Voucher not found" }, { status: 404 });
  }

  const effectiveStatus = resolveEffectiveVoucherStatus(voucher);
  if (effectiveStatus !== voucher.status && (effectiveStatus === "ACTIVE" || effectiveStatus === "EXPIRED")) {
    await prisma.voucher.update({
      where: { id: voucher.id },
      data: { status: effectiveStatus },
    });
  }

  const qrDataUrl = await generateQrDataUrl(voucher.code);

  return NextResponse.json({
    voucher: {
      id: voucher.id,
      code: voucher.code,
      status: effectiveStatus,
      activatesAt: voucher.activatesAt,
      expiresAt: voucher.expiresAt,
      redeemedAt: voucher.redeemedAt,
      guestFirstName: voucher.guest.fullName.split(" ")[0],
      guestPhoneMasked: voucher.guest.phoneMasked,
      tenantName: voucher.tenant.name,
      outletName: voucher.outlet.name,
      outletSlug: voucher.outlet.slug,
      outletAddress: voucher.outlet.address,
      googleReviewUrl: voucher.outlet.googleReviewUrl,
      brandConfig: voucher.tenant.brandConfig,
      rule: {
        name: voucher.voucherRule.name,
        rewardType: voucher.voucherRule.rewardType,
        discountValue: voucher.voucherRule.discountValue,
        minBillPaise: voucher.voucherRule.minBillPaise,
        maxDiscountPaise: voucher.voucherRule.maxDiscountPaise,
        exclusionsText: voucher.voucherRule.exclusionsText,
      },
      redemption: voucher.redemption,
      qrDataUrl,
    },
  });
}
