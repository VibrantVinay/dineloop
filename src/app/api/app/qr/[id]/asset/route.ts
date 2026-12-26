import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth } from "@/lib/auth";
import { generatePrintableCardPdf, generateQrPngBuffer, generateQrSvg } from "@/lib/qr";
import { BRAND, resolveBrandConfig } from "@/lib/brand";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const { id } = await context.params;
    const format = new URL(req.url).searchParams.get("format") ?? "svg";
    const themeOverride = new URL(req.url).searchParams.get("theme");

    const qr = await prisma.qrCode.findUnique({
      where: { id },
      include: { tenant: true, outlet: true },
    });
    if (!qr) return NextResponse.json({ error: "QR not found" }, { status: 404 });
    if (user.role !== "SUPER_ADMIN" && qr.tenantId !== user.tenantId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const url = `${BRAND.appUrl}${qr.targetUrl.startsWith("/") ? qr.targetUrl : `/r/${qr.code}`}`;

    if (format === "svg") {
      const svg = await generateQrSvg(url);
      return new NextResponse(svg, {
        headers: {
          "Content-Type": "image/svg+xml",
          "Content-Disposition": `attachment; filename="${qr.code}.svg"`,
        },
      });
    }

    if (format === "png") {
      const png = await generateQrPngBuffer(url);
      return new NextResponse(new Uint8Array(png), {
        headers: {
          "Content-Type": "image/png",
          "Content-Disposition": `attachment; filename="${qr.code}.png"`,
        },
      });
    }

    const brand = resolveBrandConfig(qr.tenant.brandConfig);
    const pdf = await generatePrintableCardPdf({
      venueName: qr.tenant.name,
      label: qr.label,
      subtitle: "Unlock an exclusive reward on your next visit & join our birthday club.",
      targetUrl: url,
      theme: themeOverride === "obsidian" ? "obsidian" : brand.theme,
      accentColor: brand.primaryColor,
      brandFooter: BRAND.name,
    });

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${qr.code}-table-tent.pdf"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
