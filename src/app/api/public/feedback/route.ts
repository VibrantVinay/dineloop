import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendEmail, buildBrandedEmailHtml } from "@/lib/adapters/email";
import { BRAND } from "@/lib/brand";

const feedbackSchema = z.object({
  outletSlug: z.string().min(2),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
  clickedGoogleReviewLink: z.boolean().optional(),
  feedbackToken: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = feedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please select a rating between 1 and 5." }, { status: 400 });
    }

    const outlet = await prisma.outlet.findUnique({
      where: { slug: parsed.data.outletSlug },
      include: { tenant: true },
    });
    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const created = parsed.data.feedbackToken
      ? await prisma.feedbackResponse.upsert({
          where: { token: parsed.data.feedbackToken },
          update: {
            rating: parsed.data.rating,
            comment: parsed.data.comment ?? null,
            clickedGoogleReviewLink: parsed.data.clickedGoogleReviewLink ?? false,
          },
          create: {
            tenantId: outlet.tenantId,
            outletId: outlet.id,
            token: parsed.data.feedbackToken,
            rating: parsed.data.rating,
            comment: parsed.data.comment ?? null,
            clickedGoogleReviewLink: parsed.data.clickedGoogleReviewLink ?? false,
            status: parsed.data.rating <= 3 ? "OPEN" : "RESOLVED",
          },
        })
      : await prisma.feedbackResponse.create({
          data: {
            tenantId: outlet.tenantId,
            outletId: outlet.id,
            rating: parsed.data.rating,
            comment: parsed.data.comment ?? null,
            clickedGoogleReviewLink: parsed.data.clickedGoogleReviewLink ?? false,
            status: parsed.data.rating <= 3 ? "OPEN" : "RESOLVED",
          },
        });

    // Notify manager via Resend if low rating (1-3 stars)
    if (parsed.data.rating <= 3) {
      const owner = await prisma.user.findFirst({
        where: { tenantId: outlet.tenantId, role: "TENANT_OWNER" },
      });
      if (owner?.email) {
        await sendEmail({
          to: owner.email,
          subject: `Urgent ${parsed.data.rating}★ Guest Feedback - ${outlet.name}`,
          html: buildBrandedEmailHtml({
            brandName: BRAND.name,
            heading: `Needs attention: ${parsed.data.rating}★ review received`,
            bodyHtml: `<p>A guest left a <strong>${parsed.data.rating}-star</strong> experience rating at <strong>${outlet.name}</strong>.</p><p style="background:#FAF7F2;padding:12px;border-radius:8px;border:1px solid #E6DEC8"><em>"${parsed.data.comment || "No comment provided"}"</em></p>`,
            ctaLabel: "Open Feedback Inbox",
            ctaUrl: `${BRAND.appUrl}/app/reviews`,
          }),
        });
      }
    }

    return NextResponse.json({
      ok: true,
      feedback: { id: created.id, rating: created.rating },
      googleReviewUrl: outlet.googleReviewUrl,
    });
  } catch (err) {
    console.error("[public-feedback]", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not submit feedback" }, { status: 500 });
  }
}
