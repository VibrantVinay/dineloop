import crypto from "crypto";
import { getEnv } from "@/env";

export interface PaymentIntentInput {
  amountPaise: number;
  currency?: string;
  receipt: string;
  notes?: Record<string, string>;
}

export interface PaymentIntentResult {
  provider: "mock" | "razorpay";
  orderId: string;
  amountPaise: number;
  currency: string;
  status: "created" | "paid";
}

export async function createPaymentOrder(
  input: PaymentIntentInput
): Promise<PaymentIntentResult> {
  const env = getEnv();
  if (
    env.PAYMENT_PROVIDER === "razorpay" &&
    env.RAZORPAY_KEY_ID &&
    env.RAZORPAY_KEY_SECRET
  ) {
    // Razorpay API integration pattern (ready when live keys are provided)
    const auth = Buffer.from(
      `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
    ).toString("base64");
    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: input.currency ?? "INR",
        receipt: input.receipt,
        notes: input.notes ?? {},
      }),
    });
    if (res.ok) {
      const data = (await res.json()) as { id: string; amount: number; currency: string };
      return {
        provider: "razorpay",
        orderId: data.id,
        amountPaise: data.amount,
        currency: data.currency,
        status: "created",
      };
    }
  }
  return {
    provider: "mock",
    orderId: `pay_mock_${crypto.randomBytes(6).toString("hex")}`,
    amountPaise: input.amountPaise,
    currency: input.currency ?? "INR",
    status: "paid",
  };
}
