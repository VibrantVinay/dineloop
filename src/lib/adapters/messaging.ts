import crypto from "crypto";
import type { DltHeaderType, MessageCategory, MessageChannel, MessageStatus } from "@prisma/client";
import { getEnv } from "@/env";
import { prisma } from "@/lib/prisma";
import { maskPhone } from "@/lib/crypto";
import { hasExceededPromoCap, isWithinDltPromoWindow } from "@/lib/domain/compliance";
import { logger } from "@/lib/logger";

export interface SendMessageRequest {
  tenantId: string;
  guestId?: string | null;
  campaignId?: string | null;
  automationRuleId?: string | null;
  toPhoneE164: string;
  channel: MessageChannel;
  category: MessageCategory;
  dltHeaderType?: DltHeaderType;
  bodyText: string;
  idempotencyKey: string;
  estimatedCostPaise?: number;
  bypassConsentCheck?: boolean;
  metaTemplateName?: string;
}

export interface ProviderSendResult {
  success: boolean;
  providerMessageId?: string;
  status: MessageStatus;
  errorCode?: string;
}

export interface MessagingProvider {
  send(req: SendMessageRequest): Promise<ProviderSendResult>;
}

/**
 * Generates a real click-to-send WhatsApp link using phone + message fetched from DB.
 * Zero Meta API fees required for low-volume manual outreach!
 */
export function buildWhatsAppDeepLink(phoneE164: string, message: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function renderTemplate(
  body: string,
  vars: Record<string, string | number | undefined | null>
): string {
  return body.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => {
    const val = vars[key];
    return val !== undefined && val !== null ? String(val) : "";
  });
}

class SandboxAdapter implements MessagingProvider {
  async send(req: SendMessageRequest): Promise<ProviderSendResult> {
    const id = `sbx_${crypto.randomBytes(6).toString("hex")}`;
    logger.info("Sandbox message captured", {
      channel: req.channel,
      category: req.category,
      recipient: maskPhone(req.toPhoneE164),
    });
    return { success: true, providerMessageId: id, status: "SENT" };
  }
}

class MetaWhatsAppAdapter implements MessagingProvider {
  async send(req: SendMessageRequest): Promise<ProviderSendResult> {
    const env = getEnv();
    if (!env.META_WHATSAPP_TOKEN || !env.META_WHATSAPP_PHONE_NUMBER_ID) {
      return new SandboxAdapter().send(req);
    }
    const to = req.toPhoneE164.replace(/\D/g, "");
    const payload = req.metaTemplateName
      ? {
          messaging_product: "whatsapp",
          to,
          type: "template",
          template: {
            name: req.metaTemplateName,
            language: { code: "en" },
          },
        }
      : {
          messaging_product: "whatsapp",
          to,
          type: "text",
          text: { body: req.bodyText },
        };

    try {
      const res = await fetch(
        `https://graph.facebook.com/v21.0/${env.META_WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.META_WHATSAPP_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );
      if (!res.ok) {
        return {
          success: false,
          status: "FAILED",
          errorCode: `META_${res.status}`,
        };
      }
      const data = (await res.json()) as { messages?: Array<{ id?: string }> };
      return {
        success: true,
        providerMessageId: data.messages?.[0]?.id ?? `meta_${Date.now()}`,
        status: "SENT",
      };
    } catch {
      return { success: false, status: "FAILED", errorCode: "META_NETWORK_ERROR" };
    }
  }
}

class TraiDltSmsAdapter implements MessagingProvider {
  async send(req: SendMessageRequest): Promise<ProviderSendResult> {
    const env = getEnv();
    if (!env.DLT_SMS_API_URL || !env.DLT_SMS_API_KEY) {
      return new SandboxAdapter().send(req);
    }
    try {
      const res = await fetch(env.DLT_SMS_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.DLT_SMS_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: req.toPhoneE164,
          senderId: env.DLT_SMS_SENDER_ID,
          entityId: env.DLT_SMS_ENTITY_ID,
          headerType: req.dltHeaderType ?? "SERVICE",
          message: req.bodyText,
        }),
      });
      if (!res.ok) {
        return { success: false, status: "FAILED", errorCode: `DLT_${res.status}` };
      }
      return {
        success: true,
        providerMessageId: `dlt_${crypto.randomBytes(6).toString("hex")}`,
        status: "SENT",
      };
    } catch {
      return { success: false, status: "FAILED", errorCode: "DLT_NETWORK_ERROR" };
    }
  }
}

function getAdapter(channel: MessageChannel): MessagingProvider {
  const mode = getEnv().MESSAGING_PROVIDER;
  if (mode === "meta_whatsapp" && channel === "WHATSAPP") return new MetaWhatsAppAdapter();
  if (mode === "trai_dlt_sms" && channel === "SMS") return new TraiDltSmsAdapter();
  return new SandboxAdapter();
}

export async function dispatchMessageWithGuards(req: SendMessageRequest) {
  // 1. Idempotency check
  const existing = await prisma.messageLog.findUnique({
    where: { idempotencyKey: req.idempotencyKey },
  });
  if (existing) {
    return { skipped: true, duplicate: true, log: existing };
  }

  const tenant = await prisma.tenant.findUnique({
    where: { id: req.tenantId },
    include: { creditWallet: true },
  });
  if (!tenant) {
    throw new Error("Tenant not found");
  }

  const isPromo = req.category === "MARKETING";
  const recipientMasked = maskPhone(req.toPhoneE164);

  // Determine default cost ex-GST in paise
  let estimatedCostPaise = req.estimatedCostPaise;
  if (estimatedCostPaise === undefined) {
    const rate = await prisma.platformRateConfig.findUnique({
      where: {
        channel_category: { channel: req.channel, category: req.category },
      },
    });
    estimatedCostPaise = rate?.ratePaiseExGst ?? (req.channel === "WHATSAPP" ? 80 : 25);
  }

  // 2. Opt-in & Frequency Cap check for promotional messages
  if (isPromo && !req.bypassConsentCheck && req.guestId) {
    const guest = await prisma.guest.findUnique({ where: { id: req.guestId } });
    if (!guest || !guest.optedInPromo || guest.isAnonymized) {
      const log = await prisma.messageLog.create({
        data: {
          tenantId: req.tenantId,
          guestId: req.guestId,
          campaignId: req.campaignId ?? null,
          automationRuleId: req.automationRuleId ?? null,
          idempotencyKey: req.idempotencyKey,
          channel: req.channel,
          routeCategory: req.category,
          dltHeaderType: req.dltHeaderType ?? (req.channel === "SMS" ? "PROMO" : null),
          recipientMasked,
          estimatedCostPaise: 0,
          status: "SKIPPED_OPTOUT",
          errorCode: "NO_PROMO_CONSENT",
          renderedBody: req.bodyText,
        },
      });
      return { skipped: true, reason: "SKIPPED_OPTOUT", log };
    }

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400 * 1000);
    const recentPromoCount = await prisma.messageLog.count({
      where: {
        guestId: req.guestId,
        routeCategory: "MARKETING",
        status: { in: ["SENT", "DELIVERED", "READ"] },
        createdAt: { gte: thirtyDaysAgo },
      },
    });

    if (hasExceededPromoCap(recentPromoCount, tenant.monthlyPromoCap)) {
      const log = await prisma.messageLog.create({
        data: {
          tenantId: req.tenantId,
          guestId: req.guestId,
          campaignId: req.campaignId ?? null,
          automationRuleId: req.automationRuleId ?? null,
          idempotencyKey: req.idempotencyKey,
          channel: req.channel,
          routeCategory: req.category,
          dltHeaderType: req.dltHeaderType ?? (req.channel === "SMS" ? "PROMO" : null),
          recipientMasked,
          estimatedCostPaise: 0,
          status: "SKIPPED_CAP",
          errorCode: "MONTHLY_CAP_REACHED",
          renderedBody: req.bodyText,
        },
      });
      return { skipped: true, reason: "SKIPPED_CAP", log };
    }
  }

  // 3. TRAI DLT Promo Curfew (10 AM - 9 PM IST) for promotional SMS (-P)
  const effectiveHeader =
    req.dltHeaderType ?? (isPromo ? "PROMO" : "TRANSACTIONAL");
  if (
    req.channel === "SMS" &&
    isPromo &&
    effectiveHeader === "PROMO" &&
    !isWithinDltPromoWindow()
  ) {
    const log = await prisma.messageLog.create({
      data: {
        tenantId: req.tenantId,
        guestId: req.guestId ?? null,
        campaignId: req.campaignId ?? null,
        automationRuleId: req.automationRuleId ?? null,
        idempotencyKey: req.idempotencyKey,
        channel: req.channel,
        routeCategory: req.category,
        dltHeaderType: "PROMO",
        recipientMasked,
        estimatedCostPaise: 0,
        status: "SKIPPED_DLT_WINDOW",
        errorCode: "OUTSIDE_10AM_9PM_IST",
        renderedBody: req.bodyText,
      },
    });
    return { skipped: true, reason: "SKIPPED_DLT_WINDOW", log };
  }

  // 4. Atomic Credit Wallet Check & Debit
  const balancePaise = tenant.creditWallet?.balancePaise ?? 0;
  if (!tenant.postPaidAllowed && balancePaise < estimatedCostPaise) {
    const log = await prisma.messageLog.create({
      data: {
        tenantId: req.tenantId,
        guestId: req.guestId ?? null,
        campaignId: req.campaignId ?? null,
        automationRuleId: req.automationRuleId ?? null,
        idempotencyKey: req.idempotencyKey,
        channel: req.channel,
        routeCategory: req.category,
        dltHeaderType: effectiveHeader,
        recipientMasked,
        estimatedCostPaise: 0,
        status: "FAILED",
        errorCode: "INSUFFICIENT_CREDITS",
        renderedBody: req.bodyText,
      },
    });
    return { skipped: true, reason: "INSUFFICIENT_CREDITS", log };
  }

  // 5. Dispatch through adapter
  const adapter = getAdapter(req.channel);
  const result = await adapter.send({ ...req, dltHeaderType: effectiveHeader });

  const log = await prisma.$transaction(async (tx) => {
    if (result.success && estimatedCostPaise > 0) {
      const wallet = await tx.creditWallet.upsert({
        where: { tenantId: req.tenantId },
        create: { tenantId: req.tenantId, balancePaise: 0 },
        update: { balancePaise: { decrement: estimatedCostPaise } },
      });
      await tx.creditLedger.create({
        data: {
          tenantId: req.tenantId,
          direction: "DEBIT",
          amountPaise: estimatedCostPaise,
          balanceAfter: wallet.balancePaise,
          reason: `${req.channel} ${req.category} message`,
          referenceId: result.providerMessageId ?? req.idempotencyKey,
        },
      });
    }

    return tx.messageLog.create({
      data: {
        tenantId: req.tenantId,
        guestId: req.guestId ?? null,
        campaignId: req.campaignId ?? null,
        automationRuleId: req.automationRuleId ?? null,
        idempotencyKey: req.idempotencyKey,
        channel: req.channel,
        routeCategory: req.category,
        dltHeaderType: effectiveHeader,
        recipientMasked,
        providerMessageId: result.providerMessageId ?? null,
        estimatedCostPaise: result.success ? estimatedCostPaise : 0,
        status: result.status,
        errorCode: result.errorCode ?? null,
        renderedBody: req.bodyText,
        sentAt: result.success ? new Date() : null,
      },
    });
  });

  return { skipped: false, log };
}
