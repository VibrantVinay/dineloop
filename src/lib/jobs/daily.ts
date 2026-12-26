import { prisma } from "@/lib/prisma";
import { getIstParts } from "@/lib/utils";
import {
  isEventDueOnDate,
  makeAnniversaryIdempotencyKey,
  makeBirthdayIdempotencyKey,
  makeWinBackIdempotencyKey,
} from "@/lib/domain/compliance";
import { classifyRfmSegment } from "@/lib/domain/rfm";
import { computeVoucherWindow, generateVoucherCode } from "@/lib/domain/voucher";
import { dispatchMessageWithGuards, renderTemplate } from "@/lib/adapters/messaging";

export async function runDailyAutomationJob() {
  const startedAt = new Date();
  const ist = getIstParts(startedAt);
  const isoMonth = `${ist.year}-${String(ist.month).padStart(2, "0")}`;

  const stats = {
    tenantsProcessed: 0,
    rfmUpdated: 0,
    birthdaysSent: 0,
    anniversariesSent: 0,
    winbacksSent: 0,
    vouchersExpired: 0,
    vouchersActivated: 0,
    skipped: 0,
  };

  try {
    // 1. Transition voucher states
    const now = new Date();
    const expiredRes = await prisma.voucher.updateMany({
      where: {
        status: { in: ["LOCKED", "ACTIVE"] },
        expiresAt: { lt: now },
      },
      data: { status: "EXPIRED" },
    });
    stats.vouchersExpired = expiredRes.count;

    const activatedRes = await prisma.voucher.updateMany({
      where: {
        status: "LOCKED",
        activatesAt: { lte: now },
        expiresAt: { gte: now },
      },
      data: { status: "ACTIVE" },
    });
    stats.vouchersActivated = activatedRes.count;

    // 2. Process tenants
    const tenants = await prisma.tenant.findMany({
      include: {
        outlets: { where: { active: true }, take: 1 },
        automationRules: { where: { active: true }, include: { template: true, voucherRule: true } },
      },
    });

    for (const tenant of tenants) {
      stats.tenantsProcessed++;
      const primaryOutlet = tenant.outlets[0];
      if (!primaryOutlet) continue;

      const guests = await prisma.guest.findMany({
        where: { tenantId: tenant.id, isAnonymized: false },
      });

      // 2a. RFM Segmentation recompute
      for (const guest of guests) {
        const segment = classifyRfmSegment({
          totalVisits: guest.totalVisits,
          lifetimeSpendPaise: guest.lifetimeSpendPaise,
          lastVisitAt: guest.lastVisitAt,
          now,
        });
        if (segment !== guest.rfmSegment) {
          await prisma.guest.update({
            where: { id: guest.id },
            data: { rfmSegment: segment },
          });
          stats.rfmUpdated++;
        }
      }

      const bdayRule = tenant.automationRules.find((r) => r.triggerType === "BIRTHDAY");
      const annivRule = tenant.automationRules.find((r) => r.triggerType === "ANNIVERSARY");
      const winBack30Rule = tenant.automationRules.find((r) => r.triggerType === "WIN_BACK_30D");

      for (const guest of guests) {
        if (!guest.optedInPromo) continue;

        // 2b. Birthday Trigger (Feb 29 -> Feb 28 in non-leap years)
        if (bdayRule && isEventDueOnDate(guest.birthdayDay, guest.birthdayMonth, ist)) {
          const idempKey = makeBirthdayIdempotencyKey(tenant.id, guest.id, ist.year);
          let code = "BDAY15";
          if (bdayRule.voucherRule) {
            const win = computeVoucherWindow({
              nextVisitDelayHours: 0,
              validityDays: bdayRule.voucherRule.validityDays,
            });
            const existing = await prisma.messageLog.findUnique({ where: { idempotencyKey: idempKey } });
            if (!existing) {
              code = generateVoucherCode("BD");
              await prisma.voucher.create({
                data: {
                  tenantId: tenant.id,
                  outletId: primaryOutlet.id,
                  guestId: guest.id,
                  voucherRuleId: bdayRule.voucherRule.id,
                  code,
                  status: win.initialStatus,
                  activatesAt: win.activatesAt,
                  expiresAt: win.expiresAt,
                },
              });
            }
          }
          const body = renderTemplate(
            bdayRule.template?.bodyText ??
              "Happy Birthday {{name}}! Celebrate at {{venue}} with a special treat. Show code {{code}} on your visit. Reply STOP to opt out.",
            { name: guest.fullName.split(" ")[0], venue: tenant.name, code, expiry: "14 days" }
          );
          const res = await dispatchMessageWithGuards({
            tenantId: tenant.id,
            guestId: guest.id,
            automationRuleId: bdayRule.id,
            toPhoneE164: guest.phoneE164,
            channel: bdayRule.channelPreference,
            category: "MARKETING",
            bodyText: body,
            idempotencyKey: idempKey,
          });
          if (res.skipped) stats.skipped++;
          else stats.birthdaysSent++;
        }

        // 2c. Anniversary Trigger
        if (annivRule && isEventDueOnDate(guest.anniversaryDay, guest.anniversaryMonth, ist)) {
          const idempKey = makeAnniversaryIdempotencyKey(tenant.id, guest.id, ist.year);
          const body = renderTemplate(
            annivRule.template?.bodyText ??
              "Happy Anniversary {{name}}! Enjoy a complimentary dessert at {{venue}} this week. Reply STOP to opt out.",
            { name: guest.fullName.split(" ")[0], venue: tenant.name, code: "ANV26" }
          );
          const res = await dispatchMessageWithGuards({
            tenantId: tenant.id,
            guestId: guest.id,
            automationRuleId: annivRule.id,
            toPhoneE164: guest.phoneE164,
            channel: annivRule.channelPreference,
            category: "MARKETING",
            bodyText: body,
            idempotencyKey: idempKey,
          });
          if (res.skipped) stats.skipped++;
          else stats.anniversariesSent++;
        }

        // 2d. 30-day Win-Back
        if (winBack30Rule && guest.lastVisitAt) {
          const daysAgo = Math.floor((now.getTime() - guest.lastVisitAt.getTime()) / (86400 * 1000));
          if (daysAgo >= 30 && daysAgo < 59) {
            const idempKey = makeWinBackIdempotencyKey(tenant.id, guest.id, 30, isoMonth);
            const body = renderTemplate(
              winBack30Rule.template?.bodyText ??
                "We miss you at {{venue}}, {{name}}! Come back this week for a special welcome-back treat. Reply STOP to opt out.",
              { name: guest.fullName.split(" ")[0], venue: tenant.name, code: "MISS10" }
            );
            const res = await dispatchMessageWithGuards({
              tenantId: tenant.id,
              guestId: guest.id,
              automationRuleId: winBack30Rule.id,
              toPhoneE164: guest.phoneE164,
              channel: winBack30Rule.channelPreference,
              category: "MARKETING",
              bodyText: body,
              idempotencyKey: idempKey,
            });
            if (res.skipped) stats.skipped++;
            else stats.winbacksSent++;
          }
        }
      }
    }

    const finishedAt = new Date();
    await prisma.jobRunLog.create({
      data: {
        jobName: "daily_automations_rfm",
        status: "SUCCESS",
        summary: stats,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        startedAt,
        finishedAt,
      },
    });
    return stats;
  } catch (err) {
    const finishedAt = new Date();
    await prisma.jobRunLog.create({
      data: {
        jobName: "daily_automations_rfm",
        status: "FAILED",
        summary: stats,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        errorText: err instanceof Error ? err.message : "unknown",
        startedAt,
        finishedAt,
      },
    });
    throw err;
  }
}
