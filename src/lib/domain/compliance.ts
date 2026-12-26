import { getIstParts } from "@/lib/utils";

export const DEFAULT_CONSENT_VERSION = "v1.0-dpdp-2026";

export function buildConsentSnapshot(brandName: string): string {
  return `Yes, send me exclusive birthday treats, festive menus, and special offers from ${brandName} via WhatsApp/SMS (up to 4 messages/month). Reply STOP anytime to opt out.`;
}

/**
 * TRAI DLT Promotional SMS window: 10:00 AM to 9:00 PM IST.
 * Transactional / Service / Utility messages bypass the promo curfew.
 */
export function isWithinDltPromoWindow(date: Date = new Date()): boolean {
  const ist = getIstParts(date);
  return ist.hour >= 10 && ist.hour < 21;
}

export function getNextDltPromoWindowStart(date: Date = new Date()): Date {
  const ist = getIstParts(date);
  // Construct IST date shifted safely using UTC offset (+05:30)
  const targetDay = ist.hour >= 21 ? ist.day + 1 : ist.day;
  const iso = new Date(
    Date.UTC(ist.year, ist.month - 1, targetDay, 4, 30, 0) // 04:30 UTC === 10:00 IST
  );
  return iso;
}

export function isStopKeyword(message: string): boolean {
  const norm = message.trim().toUpperCase();
  return ["STOP", "UNSUBSCRIBE", "CANCEL", "OPTOUT", "OPT OUT"].includes(norm);
}

/**
 * Matches birthday/anniversary DD/MM in IST.
 * Handles Feb 29 birthdays cleanly on Feb 28 in non-leap years.
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function isEventDueOnDate(
  day: number | null | undefined,
  month: number | null | undefined,
  target: { year: number; month: number; day: number }
): boolean {
  if (!day || !month) return false;
  if (month === target.month && day === target.day) return true;
  if (
    month === 2 &&
    day === 29 &&
    !isLeapYear(target.year) &&
    target.month === 2 &&
    target.day === 28
  ) {
    return true;
  }
  return false;
}

export function makeBirthdayIdempotencyKey(
  tenantId: string,
  guestId: string,
  year: number
): string {
  return `bday:${tenantId}:${guestId}:${year}`;
}

export function makeAnniversaryIdempotencyKey(
  tenantId: string,
  guestId: string,
  year: number
): string {
  return `anniv:${tenantId}:${guestId}:${year}`;
}

export function makeWinBackIdempotencyKey(
  tenantId: string,
  guestId: string,
  days: 30 | 60,
  isoMonth: string
): string {
  return `winback:${days}:${tenantId}:${guestId}:${isoMonth}`;
}

export function hasExceededPromoCap(
  promoMessagesLast30Days: number,
  monthlyPromoCap: number
): boolean {
  return promoMessagesLast30Days >= monthlyPromoCap;
}
