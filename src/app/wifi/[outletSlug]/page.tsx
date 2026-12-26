import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { GuestSignupForm } from "@/components/GuestSignupForm";

export const dynamic = "force-dynamic";

export default async function WifiPortalPage({
  params,
}: {
  params: Promise<{ outletSlug: string }>;
}) {
  const { outletSlug } = await params;
  const outlet = await prisma.outlet.findUnique({
    where: { slug: outletSlug },
    include: { tenant: true },
  });
  if (!outlet) notFound();

  return (
    <GuestSignupForm
      outletSlug={outlet.slug}
      venueName={outlet.tenant.name}
      label="Free Guest Wi-Fi"
      wifiMode
      wifiSsid={outlet.wifiSsid}
      ctaLabel="Connect Wi-Fi & Unlock 10% Off"
    />
  );
}
