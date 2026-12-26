import { Resend } from "resend";
import { getEnv } from "@/env";
import { logger } from "@/lib/logger";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail(input: SendEmailInput): Promise<{
  sent: boolean;
  sandbox?: boolean;
  id?: string;
  error?: string;
}> {
  const env = getEnv();
  if (!env.RESEND_API_KEY) {
    logger.info("Email sandboxed (no RESEND_API_KEY configured)", {
      subject: input.subject,
    });
    return { sent: true, sandbox: true, id: `mail_sbx_${Date.now()}` };
  }

  try {
    const resend = new Resend(env.RESEND_API_KEY);
    const { data, error } = await resend.emails.send({
      from: env.RESEND_FROM_EMAIL,
      to: input.to,
      subject: input.subject,
      html: input.html,
    });
    if (error) {
      logger.warn("Resend email delivery notice", { error: error.message });
      return { sent: false, error: error.message };
    }
    return { sent: true, id: data?.id };
  } catch (err) {
    logger.error("Resend email error", {
      error: err instanceof Error ? err.message : "unknown",
    });
    return { sent: false, error: "email_provider_error" };
  }
}

export function buildBrandedEmailHtml(params: {
  brandName: string;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
}): string {
  const ctaBlock =
    params.ctaLabel && params.ctaUrl
      ? `<p style="margin:24px 0"><a href="${params.ctaUrl}" style="display:inline-block;background:#B88B32;color:#ffffff;padding:12px 24px;border-radius:10px;text-decoration:none;font-weight:600;font-size:14px">${params.ctaLabel}</a></p>`
      : "";
  return `<!doctype html>
<html>
  <body style="margin:0;padding:32px;background:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#17181C">
    <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E6DEC8;border-radius:16px;padding:32px">
      <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#B88B32;font-weight:700;margin-bottom:10px">${params.brandName}</div>
      <h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#17181C">${params.heading}</h1>
      <div style="font-size:15px;line-height:1.6;color:#4B463E">${params.bodyHtml}</div>
      ${ctaBlock}
      <hr style="border:none;border-top:1px solid #EEE7D7;margin:28px 0 16px" />
      <p style="margin:0;font-size:12px;color:#857E71">Sent via ${params.brandName} · India DPDP &amp; TRAI DLT Ready Hospitality Platform</p>
    </div>
  </body>
</html>`;
}
