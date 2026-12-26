import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GuestSignupForm } from "@/components/GuestSignupForm";

export const dynamic = "force-dynamic";

export default async function QrSignupPage({
  params,
}: {
  params: Promise<{ qrCode: string }>;
}) {
  const { qrCode } = await params;
  const qr = await prisma.qrCode.findUnique({
    where: { code: qrCode },
    include: { tenant: true, outlet: true },
  });

  if (!qr || !qr.active) notFound();

  // Record scan event asynchronously
  await prisma.$transaction([
    prisma.qrCode.update({
      where: { id: qr.id },
      data: { scanCount: { increment: 1 } },
    }),
    prisma.qrScanEvent.create({
      data: { qrCodeId: qr.id, deviceType: "mobile", sourceTag: qr.placementType },
    }),
  ]);

  return (
    <GuestSignupForm
      qrCode={qr.code}
      venueName={qr.tenant.name}
      label={qr.label}
      tagline="No app download · Takes 10 seconds · Next-visit reward"
    />
  );
}
