import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, logAudit, requireAuth, requireTenantId } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [tenant, creditLedger, faqs] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        include: {
          plan: true,
          creditWallet: true,
          outlets: {
            select: {
              id: true,
              name: true,
              slug: true,
              address: true,
              city: true,
              phone: true,
              googleReviewUrl: true,
              upiId: true,
              wifiSsid: true,
              breakfastTimings: true,
              localNotes: true,
            },
          },
        },
      }),
      prisma.creditLedger.findMany({
        where: { tenantId },
        orderBy: { createdAt: "desc" },
        take: 15,
      }),
      prisma.aiFaqKnowledge.findMany({
        where: { outlet: { tenantId } },
        orderBy: { createdAt: "desc" },
      }),
    ]);
    return NextResponse.json({ tenant, creditLedger, faqs });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchSchema = z.object({
  brandConfig: z
    .object({
      theme: z.enum(["cream", "obsidian"]),
      primaryColor: z.string(),
      accentColor: z.string(),
      tagline: z.string().optional(),
      logoUrl: z.string().optional(),
    })
    .optional(),
  fssaiNumber: z.string().optional(),
  gstin: z.string().optional(),
  monthlyPromoCap: z.coerce.number().int().min(1).max(12).optional(),
  privacyNoticeText: z.string().optional(),
  googleReviewUrl: z.string().optional(),
  wifiPassword: z.string().optional(),
  outletId: z.string().optional(),
  newFaq: z.object({ question: z.string().min(3), answer: z.string().min(3), outletId: z.string() }).optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER"]);
    const tenantId = requireTenantId(user);
    const parsed = patchSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });

    if (parsed.data.newFaq) {
      const outlet = await prisma.outlet.findFirst({
        where: { id: parsed.data.newFaq.outletId, tenantId },
      });
      if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });
      await prisma.aiFaqKnowledge.create({
        data: {
          outletId: outlet.id,
          question: parsed.data.newFaq.question,
          answer: parsed.data.newFaq.answer,
        },
      });
    }

    const updateData: Record<string, unknown> = {};
    if (parsed.data.brandConfig) updateData.brandConfig = parsed.data.brandConfig;
    if (parsed.data.fssaiNumber !== undefined) updateData.fssaiNumber = parsed.data.fssaiNumber;
    if (parsed.data.gstin !== undefined) updateData.gstin = parsed.data.gstin;
    if (parsed.data.monthlyPromoCap !== undefined) updateData.monthlyPromoCap = parsed.data.monthlyPromoCap;
    if (parsed.data.privacyNoticeText !== undefined) updateData.privacyNoticeText = parsed.data.privacyNoticeText;

    if (Object.keys(updateData).length > 0) {
      await prisma.tenant.update({ where: { id: tenantId }, data: updateData as never });
    }

    if (parsed.data.outletId && (parsed.data.googleReviewUrl !== undefined || parsed.data.wifiPassword)) {
      const outlet = await prisma.outlet.findFirst({ where: { id: parsed.data.outletId, tenantId } });
      if (outlet) {
        await prisma.outlet.update({
          where: { id: outlet.id },
          data: {
            ...(parsed.data.googleReviewUrl !== undefined ? { googleReviewUrl: parsed.data.googleReviewUrl } : {}),
            ...(parsed.data.wifiPassword ? { wifiPasswordEnc: encryptSecret(parsed.data.wifiPassword) } : {}),
          },
        });
      }
    }

    await logAudit({
      tenantId,
      actorId: user.id,
      action: "SETTINGS_UPDATED",
      entityType: "Tenant",
      entityId: tenantId,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
