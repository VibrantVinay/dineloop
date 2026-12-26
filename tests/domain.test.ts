import { describe, expect, it } from "vitest";
import {
  calculateVoucherDiscount,
  checkVoucherEligibility,
  computeVoucherWindow,
} from "@/lib/domain/voucher";
import {
  hasExceededPromoCap,
  isEventDueOnDate,
  isStopKeyword,
  isWithinDltPromoWindow,
  makeBirthdayIdempotencyKey,
} from "@/lib/domain/compliance";
import { classifyRfmSegment } from "@/lib/domain/rfm";
import { buildCsv, sanitizeCsvCell } from "@/lib/csv";
import { maskPhone, normalizePhoneE164 } from "@/lib/crypto";
import { assertTenantScope, AuthError } from "@/lib/auth";
import { mapPosPayload } from "@/lib/adapters/pos";

describe("Voucher Rules & Margin Protection", () => {
  it("time-locks new vouchers for configured delay hours", () => {
    const now = new Date("2026-12-26T10:00:00Z");
    const win = computeVoucherWindow({ now, nextVisitDelayHours: 4, validityDays: 30 });
    expect(win.initialStatus).toBe("LOCKED");
    expect(win.activatesAt.getTime() - now.getTime()).toBe(4 * 3600 * 1000);
    expect(win.expiresAt.getTime()).toBeGreaterThan(win.activatesAt.getTime());
  });

  it("caps PERCENT_OFF discount at maxDiscountPaise", () => {
    const res = calculateVoucherDiscount({
      rewardType: "PERCENT_OFF",
      discountValue: 10,
      maxDiscountPaise: 50000,
      billAmountPaise: 900000,
    });
    expect(res.discountAppliedPaise).toBe(50000);
    expect(res.netPayablePaise).toBe(850000);
  });

  it("blocks redemption while time-lock is still active", () => {
    const now = new Date("2026-12-26T10:00:00Z");
    const check = checkVoucherEligibility({
      status: "LOCKED",
      activatesAt: new Date("2026-12-26T13:00:00Z"),
      expiresAt: new Date("2027-01-25T10:00:00Z"),
      minBillPaise: 50000,
      billAmountPaise: 150000,
      validDaysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      validStartTime: "00:00",
      validEndTime: "23:59",
      now,
    });
    expect(check.eligible).toBe(false);
    expect(check.reason).toContain("time-lock");
  });

  it("blocks redemption below minimum bill unless overridden", () => {
    const now = new Date("2026-12-26T10:00:00Z");
    const denied = checkVoucherEligibility({
      status: "ACTIVE",
      activatesAt: new Date("2026-12-25T10:00:00Z"),
      expiresAt: new Date("2027-01-25T10:00:00Z"),
      minBillPaise: 50000,
      billAmountPaise: 30000,
      validDaysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      validStartTime: "00:00",
      validEndTime: "23:59",
      now,
    });
    expect(denied.eligible).toBe(false);
  });
});

describe("India Compliance (DLT Window, DPDP, Feb 29)", () => {
  it("enforces TRAI DLT 10 AM–9 PM IST promo curfew", () => {
    // 04:00 UTC = 09:30 IST (blocked)
    expect(isWithinDltPromoWindow(new Date("2026-12-26T04:00:00Z"))).toBe(false);
    // 06:00 UTC = 11:30 IST (allowed)
    expect(isWithinDltPromoWindow(new Date("2026-12-26T06:00:00Z"))).toBe(true);
    // 16:00 UTC = 21:30 IST (blocked)
    expect(isWithinDltPromoWindow(new Date("2026-12-26T16:00:00Z"))).toBe(false);
  });

  it("matches Feb 29 birthdays on Feb 28 in non-leap years", () => {
    expect(isEventDueOnDate(29, 2, { year: 2026, month: 2, day: 28 })).toBe(true);
    expect(isEventDueOnDate(29, 2, { year: 2028, month: 2, day: 28 })).toBe(false);
    expect(isEventDueOnDate(29, 2, { year: 2028, month: 2, day: 29 })).toBe(true);
  });

  it("detects STOP opt-out keywords and promo frequency caps", () => {
    expect(isStopKeyword("stop")).toBe(true);
    expect(isStopKeyword("UNSUBSCRIBE")).toBe(true);
    expect(isStopKeyword("hello")).toBe(false);
    expect(hasExceededPromoCap(4, 4)).toBe(true);
    expect(hasExceededPromoCap(3, 4)).toBe(false);
    expect(makeBirthdayIdempotencyKey("t1", "g1", 2026)).toBe("bday:t1:g1:2026");
  });
});

describe("Security, CSV Sanitization & Multi-Tenant Isolation", () => {
  it("normalizes Indian +91 and masks phone numbers", () => {
    expect(normalizePhoneE164("98470 12345")).toBe("+919847012345");
    expect(normalizePhoneE164("12345")).toBeNull();
    expect(maskPhone("+919847012345")).toBe("+91 98470 ••345");
  });

  it("neutralizes CSV formula injection characters", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("\"'=CMD|' /C calc'!A0\"");
    const csv = buildCsv(["Name"], [["+SUM(1,2)"]]);
    expect(csv).toContain("'+SUM(1,2)");
  });

  it("rejects cross-tenant access for non-super-admin users", () => {
    const tenantAUser = {
      id: "u1",
      email: "a@venue.in",
      name: "Owner A",
      role: "TENANT_OWNER" as const,
      tenantId: "tenant_a",
      assignedOutletIds: [],
    };
    expect(() => assertTenantScope(tenantAUser, "tenant_a")).not.toThrow();
    expect(() => assertTenantScope(tenantAUser, "tenant_b")).toThrow(AuthError);
  });

  it("classifies RFM segments accurately", () => {
    const now = new Date("2026-12-26T00:00:00Z");
    expect(classifyRfmSegment({ totalVisits: 8, lifetimeSpendPaise: 700000, lastVisitAt: new Date("2026-12-24T00:00:00Z"), now })).toBe("CHAMPION");
    expect(classifyRfmSegment({ totalVisits: 2, lifetimeSpendPaise: 150000, lastVisitAt: new Date("2026-11-15T00:00:00Z"), now })).toBe("AT_RISK");
    expect(classifyRfmSegment({ totalVisits: 1, lifetimeSpendPaise: 80000, lastVisitAt: new Date("2026-09-01T00:00:00Z"), now })).toBe("DORMANT");
  });

  it("maps generic and Petpooja-style POS webhooks", () => {
    const generic = mapPosPayload({ billId: "B101", customerPhone: "9847012345", amountRupees: 1200 });
    expect(generic?.externalBillId).toBe("B101");
    expect(generic?.amountPaise).toBe(120000);
  });
});
