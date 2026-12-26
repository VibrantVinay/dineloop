import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { HotelRoomHubClient } from "@/components/HotelRoomHubClient";

export const dynamic = "force-dynamic";

export default async function HotelRoomPage({
  params,
}: {
  params: Promise<{ outletSlug: string; roomNo: string }>;
}) {
  const { outletSlug, roomNo } = await params;
  const outlet = await prisma.outlet.findUnique({
    where: { slug: outletSlug },
    include: { tenant: { select: { name: true } } },
  });
  if (!outlet) notFound();

  return (
    <HotelRoomHubClient
      outletSlug={outlet.slug}
      venueName={outlet.tenant.name}
      roomNumber={roomNo}
      wifiSsid={outlet.wifiSsid}
      wifiPassword={decryptSecret(outlet.wifiPasswordEnc)}
      breakfastTimings={outlet.breakfastTimings}
      localNotes={outlet.localNotes}
    />
  );
}
