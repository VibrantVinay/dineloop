import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";
import { dispatchMessageWithGuards, renderTemplate } from "@/lib/adapters/messaging";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [campaigns, templates, guestStats, wallet] = await Promise.all([
      prisma.campaign.findMany({
        where: { tenantId },
        include: { template: { select: { name: true, festivalTag: true } } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.messageTemplate.findMany({
        where: { OR: [{ tenantId: null }, { tenantId }] },
        orderBy: { createdAt: "asc" },
      }),
      prisma.guest.groupBy({
        by: ["rfmSegment"],
        where: { tenantId, optedInPromo: true, isAnonymized: false },
        _count: { _all: true },
      }),
      prisma.creditWallet.findUnique({ where: { tenantId } }),
    ]);

    return NextResponse.json({
      campaigns,
      templates,
      optedInBySegment: Object.fromEntries(guestStats.map((g) => [g.rfmSegment, g._count._all])),
      walletBalancePaise: wallet?.balancePaise ?? 0,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const campaignSchema = z.object({
  name: z.string().min(2).max(100),
  segment: z.string().default("ALL"),
  channel: z.enum(["WHATSAPP", "SMS"]).default("WHATSAPP"),
  templateId: z.string().optional(),
  customBody: z.string().min(5).max(800),
  sendNow: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = campaignSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid campaign data" }, { status: 400 });

    const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) return NextResponse.json({ error: "Tenant not found" }, { status: 404 });

    const whereGuests: Record<string, unknown> = { tenantId, isAnonymized: false, optedInPromo: true };
    if (parsed.data.segment !== "ALL") whereGuests.rfmSegment = parsed.data.segment;
    const audience = await prisma.guest.findMany({ where: whereGuests as never, take: 50 });

    const campaign = await prisma.campaign.create({
      data: {
        tenantId,
        name: parsed.data.name,
        audienceFilter: { segment: parsed.data.segment },
        channel: parsed.data.channel,
        templateId: parsed.data.templateId || null,
        customBody: parsed.data.customBody,
        status: parsed.data.sendNow ? "COMPLETED" : "DRAFT",
        statsJson: { estimatedAudience: audience.length },
      },
    });

    if (parsed.data.sendNow) {
      let sent = 0;
      let skipped = 0;
      for (const guest of audience) {
        const rendered = renderTemplate(parsed.data.customBody, {
          name: guest.fullName.split(" ")[0],
          venue: tenant.name,
          code: "CLUB10",
          expiry: "this Sunday",
        });
        const res = await dispatchMessageWithGuards({
          tenantId,
          guestId: guest.id,
          campaignId: campaign.id,
          toPhoneE164: guest.phoneE164,
          channel: parsed.data.channel,
          category: "MARKETING",
          bodyText: rendered,
          idempotencyKey: `cmp:${campaign.id}:${guest.id}`,
        });
        if (res.skipped) skipped++;
        else sent++;
      }
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: { statsJson: { sent, skipped, estimatedAudience: audience.length } },
      });
    }

    return NextResponse.json({ ok: true, campaign, audienceCount: audience.length });
  } catch (err) {
    return handleApiError(err);
  }
}
