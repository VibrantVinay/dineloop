import { z } from "zod";

const envSchema = z.object({
  NEXT_PUBLIC_BRAND_NAME: z.string().default("DineLoop"),
  NEXT_PUBLIC_BRAND_TAGLINE: z.string().default("Smart Guest Retention for Restaurants & Hotels"),
  NEXT_PUBLIC_APP_URL: z.string().default("http://localhost:3000"),
  NEXT_PUBLIC_PRIMARY_DOMAIN: z.string().default("dineloop.in"),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  SESSION_SECRET: z.string().min(16).default("dev-only-dineloop-session-secret-change-in-production"),
  ENCRYPTION_KEY: z.string().optional(),
  CRON_SECRET: z.string().default("dev-only-cron-secret"),
  MESSAGING_PROVIDER: z.enum(["sandbox", "meta_whatsapp", "trai_dlt_sms"]).default("sandbox"),
  META_WHATSAPP_TOKEN: z.string().optional(),
  META_WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  META_WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  META_APP_SECRET: z.string().optional(),
  DLT_SMS_API_URL: z.string().optional(),
  DLT_SMS_API_KEY: z.string().optional(),
  DLT_SMS_SENDER_ID: z.string().optional(),
  DLT_SMS_ENTITY_ID: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  RESEND_FROM_EMAIL: z.string().default("DineLoop <onboarding@resend.dev>"),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("llama-3.3-70b-versatile"),
  PAYMENT_PROVIDER: z.enum(["mock", "razorpay"]).default("mock"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  POS_WEBHOOK_SECRET: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.warn("[env] Validation warnings:", parsed.error.flatten().fieldErrors);
    return envSchema.parse({});
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
