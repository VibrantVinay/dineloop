import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, logAudit, requireAuth, requireTenantId } from "@/lib/auth";
import { buildCsv, parseCsv } from "@/lib/csv";
import { maskPhone, normalizePhoneE164 } from "@/lib/crypto";
import { buildWhatsAppDeepLink } from "@/lib/adapters/messaging";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const url = new URL(req.url);
    const tenantId = requireTenantId(user, url.searchParams.get("tenantId"));
    const search = (url.searchParams.get("q") ?? "").trim();
    const segment = url.searchParams.get("segment") ?? "";
    const exportType = url.searchParams.get("export") ?? "";

    const where: Record<string, unknown> = { tenantId, isAnonymized: false };
    if (segment && segment !== "ALL") where.rfmSegment = segment;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { phoneMasked: { contains: search } },
        { sourceQrCode: { contains: search, mode: "insensitive" } },
      ];
    }

    const guests = await prisma.guest.findMany({
      where: where as never,
      include: {
        tenant: { select: { name: true } },
        vouchers: { orderBy: { createdAt: "desc" }, take: 1, select: { code: true, status: true } },
        consentLogs: { orderBy: { createdAt: "desc" }, take: 1, select: { granted: true, createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 250,
    });

    if (exportType === "csv") {
      const csv = buildCsv(
        ["Full Name", "Phone (Masked)", "Birthday (DD/MM)", "Visits", "Lifetime Spend (INR)", "RFM Segment", "Opted In Promo", "Source QR"],
        guests.map((g) => [
          g.fullName,
          g.phoneMasked,
          g.birthdayDay && g.birthdayMonth ? `${String(g.birthdayDay).padStart(2, "0")}/${String(g.birthdayMonth).padStart(2, "0")}` : "",
          g.totalVisits,
          (g.lifetimeSpendPaise / 100).toFixed(2),
          g.rfmSegment,
          g.optedInPromo ? "YES" : "NO",
          g.sourceQrCode ?? "",
        ])
      );
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="dineloop-guests.csv"`,
        },
      });
    }

    // Attach ready-to-send real WhatsApp deep links built from DB records!
    const formatted = guests.map((g) => ({
      ...g,
      whatsAppUrl: buildWhatsAppDeepLink(
        g.phoneE164,
        `Hi ${g.fullName.split(" ")[0]}! Warm greetings from ${g.tenant.name}. We'd love to welcome you back soon!`
      ),
    }));

    return NextResponse.json({ guests: formatted });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as {
      action: "import_csv" | "dpdp_export" | "dpdp_erase";
      csvText?: string;
      guestId?: string;
      consentConfirmed?: boolean;
    };

    if (body.action === "import_csv") {
      if (!body.consentConfirmed) {
        return NextResponse.json(
          { error: "Please confirm you have guest consent before importing records." },
          { status: 400 }
        );
      }
      const { rows } = parseCsv(body.csvText ?? "");
      let imported = 0;
      let skipped = 0;
      for (const row of rows) {
        const name = row.name || row.fullname || row["full name"] || "Guest";
        const phoneRaw = row.phone || row.mobile || row.number || "";
        const phoneE164 = normalizePhoneE164(phoneRaw);
        if (!phoneE164) {
          skipped++;
          continue;
        }
        const existing = await prisma.guest.findUnique({
          where: { tenantId_phoneE164: { tenantId, phoneE164 } },
        });
        if (existing) {
          skipped++;
          continue;
        }
        await prisma.guest.create({
          data: {
            tenantId,
            fullName: name,
            phoneE164,
            phoneMasked: maskPhone(phoneE164),
            optedInPromo: false, // Safer DPDP default on imports unless explicitly collected
            sourceQrCode: "CSV_IMPORT",
            rfmSegment: "NEW_ONE_TIMER",
          },
        });
        imported++;
      }
      return NextResponse.json({ ok: true, imported, skipped });
    }

    if (body.action === "dpdp_export" && body.guestId) {
      const guest = await prisma.guest.findFirst({
        where: { id: body.guestId, tenantId },
        include: { consentLogs: true, vouchers: true, feedbackResponses: true },
      });
      if (!guest) return NextResponse.json({ error: "Guest not found" }, { status: 404 });
      await prisma.dataRequest.create({
        data: { tenantId, guestId: guest.id, requestType: "EXPORT", status: "COMPLETED", completedAt: new Date() },
      });
      return NextResponse.json({ exportData: guest });
    }

    if (body.action === "dpdp_erase" && body.guestId) {
      const guest = await prisma.guest.findFirst({ where: { id: body.guestId, tenantId } });
      if (!guest) return NextResponse.json({ error: "Guest not found" }, { status: 404 });
      const anonToken = `anon_${guest.id.slice(-8)}`;
      await prisma.$transaction([
        prisma.guest.update({
          where: { id: guest.id },
          data: {
            fullName: "Anonymized Guest",
            phoneE164: `+00${Date.now().toString().slice(-10)}`,
            phoneMasked: "ERASED",
            email: null,
            birthdayDay: null,
            birthdayMonth: null,
            anniversaryDay: null,
            anniversaryMonth: null,
            optedInPromo: false,
            isAnonymized: true,
            anonymizedAt: new Date(),
            tags: [anonToken],
          },
        }),
        prisma.dataRequest.create({
          data: { tenantId, guestId: guest.id, requestType: "ERASURE", status: "COMPLETED", completedAt: new Date() },
        }),
      ]);
      await logAudit({
        tenantId,
        actorId: user.id,
        action: "DPDP_GUEST_ERASURE",
        entityType: "Guest",
        entityId: guest.id,
      });
      return NextResponse.json({ ok: true, erased: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
