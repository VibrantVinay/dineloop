import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashIp, maskPhone, normalizePhoneE164 } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildConsentSnapshot, DEFAULT_CONSENT_VERSION } from "@/lib/domain/compliance";
import { computeVoucherWindow, generateVoucherCode } from "@/lib/domain/voucher";
import { dispatchMessageWithGuards, renderTemplate } from "@/lib/adapters/messaging";

const signupSchema = z.object({
  qrCode: z.string().min(2).max(40).optional(),
  outletSlug: z.string().min(2).max(80).optional(),
  fullName: z.string().trim().min(2, "Please enter your name").max(80),
  phone: z.string().trim().min(8, "Enter a valid mobile number").max(20),
  birthdayDay: z.coerce.number().int().min(1).max(31),
  birthdayMonth: z.coerce.number().int().min(1).max(12),
  optedInPromo: z.boolean().default(false),
});

export async function POST(req: Request) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`signup:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions from this network. Please try shortly." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid form input" },
        { status: 400 }
      );
    }

    const phoneE164 = normalizePhoneE164(parsed.data.phone);
    if (!phoneE164) {
      return NextResponse.json(
        { error: "Please enter a valid 10-digit Indian mobile number (+91) or E.164 format." },
        { status: 400 }
      );
    }

    // Validate day/month pair (allow Feb 29)
    const maxDays = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    if (parsed.data.birthdayDay > maxDays[parsed.data.birthdayMonth]) {
      return NextResponse.json({ error: "Please pick a valid birthday day and month." }, { status: 400 });
    }

    let qrRecord = parsed.data.qrCode
      ? await prisma.qrCode.findUnique({
          where: { code: parsed.data.qrCode },
          include: { tenant: true, outlet: true },
        })
      : null;

    let outlet = qrRecord?.outlet ?? null;
    let tenant = qrRecord?.tenant ?? null;

    if (!tenant && parsed.data.outletSlug) {
      const foundOutlet = await prisma.outlet.findUnique({
        where: { slug: parsed.data.outletSlug },
        include: { tenant: true },
      });
      if (foundOutlet) {
        outlet = foundOutlet;
        tenant = foundOutlet.tenant;
      }
    }

    if (!tenant || !outlet) {
      return NextResponse.json({ error: "QR code or outlet not found." }, { status: 404 });
    }

    const ipHashed = hashIp(ip);
    const consentText = buildConsentSnapshot(tenant.name);

    // Upsert guest scoped strictly to tenantId
    const existingGuest = await prisma.guest.findUnique({
      where: { tenantId_phoneE164: { tenantId: tenant.id, phoneE164 } },
    });

    const guest = existingGuest
      ? await prisma.guest.update({
          where: { id: existingGuest.id },
          data: {
            fullName: parsed.data.fullName,
            birthdayDay: parsed.data.birthdayDay,
            birthdayMonth: parsed.data.birthdayMonth,
            optedInPromo: existingGuest.optedInPromo || parsed.data.optedInPromo,
            isAnonymized: false,
            lastVisitAt: new Date(),
            totalVisits: { increment: 1 },
          },
        })
      : await prisma.guest.create({
          data: {
            tenantId: tenant.id,
            fullName: parsed.data.fullName,
            phoneE164,
            phoneMasked: maskPhone(phoneE164),
            birthdayDay: parsed.data.birthdayDay,
            birthdayMonth: parsed.data.birthdayMonth,
            optedInPromo: parsed.data.optedInPromo,
            sourceQrCode: qrRecord?.code ?? null,
            totalVisits: 1,
            lastVisitAt: new Date(),
            rfmSegment: "NEW_ONE_TIMER",
          },
        });

    // Append immutable ConsentLog entry
    await prisma.consentLog.create({
      data: {
        tenantId: tenant.id,
        guestId: guest.id,
        channel: "WHATSAPP",
        consentType: "PROMO_MARKETING",
        granted: parsed.data.optedInPromo,
        consentTextVersion: DEFAULT_CONSENT_VERSION,
        exactTextSnapshot: consentText,
        sourceQrCodeId: qrRecord?.id ?? null,
        ipHash: ipHashed,
      },
    });

    if (qrRecord) {
      await prisma.qrCode.update({
        where: { id: qrRecord.id },
        data: { signupCount: { increment: 1 } },
      });
    }

    // Find default welcome voucher rule
    let rule = await prisma.voucherRule.findFirst({
      where: { tenantId: tenant.id, active: true },
      orderBy: { isDefaultWelcome: "desc" },
    });
    if (!rule) {
      rule = await prisma.voucherRule.create({
        data: {
          tenantId: tenant.id,
          outletId: outlet.id,
          name: "10% Off Next Visit",
          rewardType: "PERCENT_OFF",
          discountValue: 10,
          minBillPaise: 50000,
          maxDiscountPaise: 50000,
          nextVisitDelayHours: 4,
          validityDays: 30,
          perPhoneCooldownDays: 30,
          isDefaultWelcome: true,
        },
      });
    }

    // Per-phone cooldown check
    const cooldownCutoff = new Date(Date.now() - rule.perPhoneCooldownDays * 86400 * 1000);
    const recentVoucher = await prisma.voucher.findFirst({
      where: {
        tenantId: tenant.id,
        guestId: guest.id,
        voucherRuleId: rule.id,
        createdAt: { gte: cooldownCutoff },
      },
      orderBy: { createdAt: "desc" },
    });

    if (recentVoucher) {
      return NextResponse.json({
        ok: true,
        existing: true,
        voucherCode: recentVoucher.code,
        voucherUrl: `/v/${recentVoucher.code}`,
        message: "Welcome back! Here is your active reward pass.",
      });
    }

    const window = computeVoucherWindow({
      nextVisitDelayHours: rule.nextVisitDelayHours,
      validityDays: rule.validityDays,
    });

    let code = generateVoucherCode("DL");
    for (let attempt = 0; attempt < 5; attempt++) {
      const clash = await prisma.voucher.findUnique({ where: { code } });
      if (!clash) break;
      code = generateVoucherCode("DL");
    }

    const voucher = await prisma.voucher.create({
      data: {
        tenantId: tenant.id,
        outletId: outlet.id,
        guestId: guest.id,
        voucherRuleId: rule.id,
        code,
        status: window.initialStatus,
        issuedViaQrId: qrRecord?.id ?? null,
        activatesAt: window.activatesAt,
        expiresAt: window.expiresAt,
      },
    });

    // Dispatch Utility voucher pass (allowed even when promo consent is unchecked!)
    const msgBody = renderTemplate(
      "Hi {{name}}! Thank you for visiting {{venue}}. Your {{discount}} next-visit voucher code is {{code}}. It unlocks in {{delay}} hrs and is valid for {{days}} days.",
      {
        name: guest.fullName.split(" ")[0],
        venue: tenant.name,
        discount:
          rule.rewardType === "PERCENT_OFF"
            ? `${rule.discountValue}% off`
            : `₹${rule.discountValue} off`,
        code: voucher.code,
        delay: rule.nextVisitDelayHours,
        days: rule.validityDays,
      }
    );

    await dispatchMessageWithGuards({
      tenantId: tenant.id,
      guestId: guest.id,
      toPhoneE164: phoneE164,
      channel: "WHATSAPP",
      category: "UTILITY",
      dltHeaderType: "TRANSACTIONAL",
      bodyText: msgBody,
      idempotencyKey: `welcome:${voucher.id}`,
      bypassConsentCheck: true,
    });

    return NextResponse.json({
      ok: true,
      voucherCode: voucher.code,
      voucherUrl: `/v/${voucher.code}`,
      status: voucher.status,
      activatesAt: voucher.activatesAt,
      expiresAt: voucher.expiresAt,
    });
  } catch (err) {
    console.error("[public-signup]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not issue voucher. Please try again." }, { status: 500 });
  }
}
