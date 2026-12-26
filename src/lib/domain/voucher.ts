import crypto from "crypto";
import type { RewardType, VoucherStatus } from "@prisma/client";
import { getIstParts } from "@/lib/utils";

export function generateVoucherCode(prefix = "DL"): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // unambiguous characters
  const bytes = crypto.randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${suffix}`;
}

export function computeVoucherWindow(params: {
  now?: Date;
  nextVisitDelayHours: number;
  validityDays: number;
}): { activatesAt: Date; expiresAt: Date; initialStatus: VoucherStatus } {
  const now = params.now ?? new Date();
  const delayHours = Math.max(0, params.nextVisitDelayHours);
  const validityDays = Math.max(1, params.validityDays);
  const activatesAt = new Date(now.getTime() + delayHours * 3600 * 1000);
  const expiresAt = new Date(now.getTime() + validityDays * 86400 * 1000);
  if (expiresAt.getTime() <= activatesAt.getTime()) {
    expiresAt.setTime(activatesAt.getTime() + 86400 * 1000);
  }
  return {
    activatesAt,
    expiresAt,
    initialStatus: delayHours > 0 ? "LOCKED" : "ACTIVE",
  };
}

export function resolveEffectiveVoucherStatus(voucher: {
  status: VoucherStatus;
  activatesAt: Date;
  expiresAt: Date;
}, now: Date = new Date()): VoucherStatus {
  if (voucher.status === "REDEEMED" || voucher.status === "VOID") {
    return voucher.status;
  }
  if (now.getTime() > voucher.expiresAt.getTime()) {
    return "EXPIRED";
  }
  if (now.getTime() < voucher.activatesAt.getTime()) {
    return "LOCKED";
  }
  return "ACTIVE";
}

export function calculateVoucherDiscount(params: {
  rewardType: RewardType;
  discountValue: number;
  maxDiscountPaise: number;
  billAmountPaise: number;
}): { discountAppliedPaise: number; netPayablePaise: number } {
  const { rewardType, discountValue, maxDiscountPaise, billAmountPaise } = params;
  let rawDiscount = 0;
  if (rewardType === "PERCENT_OFF") {
    rawDiscount = Math.round((billAmountPaise * discountValue) / 100);
  } else if (rewardType === "FLAT_OFF") {
    rawDiscount = discountValue * 100; // flat rupees -> paise
  } else if (rewardType === "FREE_ITEM" || rewardType === "BOGO") {
    rawDiscount = Math.min(maxDiscountPaise, Math.round(billAmountPaise * 0.5));
  }
  const capped = Math.min(
    rawDiscount,
    maxDiscountPaise > 0 ? maxDiscountPaise : billAmountPaise,
    billAmountPaise
  );
  const discountAppliedPaise = Math.max(0, capped);
  return {
    discountAppliedPaise,
    netPayablePaise: Math.max(0, billAmountPaise - discountAppliedPaise),
  };
}

export interface VoucherEligibilityInput {
  status: VoucherStatus;
  activatesAt: Date;
  expiresAt: Date;
  minBillPaise: number;
  billAmountPaise: number;
  validDaysOfWeek: number[];
  validStartTime: string;
  validEndTime: string;
  canOverrideMinBill?: boolean;
  now?: Date;
}

export function checkVoucherEligibility(
  input: VoucherEligibilityInput
): { eligible: boolean; reason?: string } {
  const now = input.now ?? new Date();
  if (input.status === "REDEEMED") {
    return { eligible: false, reason: "Voucher has already been redeemed." };
  }
  if (input.status === "VOID") {
    return { eligible: false, reason: "Voucher has been voided by manager." };
  }
  if (now.getTime() < input.activatesAt.getTime()) {
    return {
      eligible: false,
      reason: "Next-visit time-lock is still active. Cannot be used on the same visit.",
    };
  }
  if (now.getTime() > input.expiresAt.getTime()) {
    return { eligible: false, reason: "Voucher has expired." };
  }
  if (!input.canOverrideMinBill && input.billAmountPaise < input.minBillPaise) {
    return {
      eligible: false,
      reason: `Minimum bill of ₹${Math.round(input.minBillPaise / 100)} required.`,
    };
  }
  const ist = getIstParts(now);
  if (input.validDaysOfWeek.length > 0 && !input.validDaysOfWeek.includes(ist.dayOfWeek)) {
    return { eligible: false, reason: "Voucher is not valid on this day of the week." };
  }
  if (input.validStartTime && input.validEndTime) {
    if (ist.hhmm < input.validStartTime || ist.hhmm > input.validEndTime) {
      return {
        eligible: false,
        reason: `Valid only between ${input.validStartTime} and ${input.validEndTime} IST.`,
      };
    }
  }
  return { eligible: true };
}
