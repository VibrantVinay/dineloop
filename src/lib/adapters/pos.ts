import { normalizePhoneE164 } from "@/lib/crypto";

export interface NormalizedPosBill {
  externalBillId: string;
  guestPhoneE164: string | null;
  amountPaise: number;
  raw: Record<string, unknown>;
}

/**
 * Supports both generic webhook payloads and Petpooja-style bill sync payloads.
 */
export function mapPosPayload(payload: Record<string, unknown>): NormalizedPosBill | null {
  // Generic format
  if (typeof payload.billId === "string" || typeof payload.externalBillId === "string") {
    const externalBillId = String(payload.externalBillId ?? payload.billId);
    const phoneRaw =
      typeof payload.customerPhone === "string"
        ? payload.customerPhone
        : typeof payload.guestPhone === "string"
          ? payload.guestPhone
          : "";
    const amountRupees = Number(payload.amountRupees ?? payload.total ?? 0);
    const amountPaise =
      typeof payload.amountPaise === "number"
        ? Math.round(payload.amountPaise)
        : Math.round(amountRupees * 100);
    return {
      externalBillId,
      guestPhoneE164: phoneRaw ? normalizePhoneE164(phoneRaw) : null,
      amountPaise,
      raw: payload,
    };
  }

  // Petpooja-style nested order payload
  const properties = payload.properties as Record<string, unknown> | undefined;
  const order = (properties?.Order ?? payload.order) as Record<string, unknown> | undefined;
  const customer = (properties?.Customer ?? payload.customer) as
    | Record<string, unknown>
    | undefined;
  if (order) {
    const externalBillId = String(order.orderID ?? order.bill_no ?? `pp_${Date.now()}`);
    const phoneRaw = String(customer?.phone ?? customer?.mobile ?? "");
    const amountRupees = Number(order.total ?? order.grand_total ?? 0);
    return {
      externalBillId,
      guestPhoneE164: phoneRaw ? normalizePhoneE164(phoneRaw) : null,
      amountPaise: Math.round(amountRupees * 100),
      raw: payload,
    };
  }

  return null;
}
