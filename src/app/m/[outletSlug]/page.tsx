import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { DigitalMenuClient } from "@/components/DigitalMenuClient";

export const dynamic = "force-dynamic";

export default async function DigitalMenuPage({
  params,
}: {
  params: Promise<{ outletSlug: string }>;
}) {
  const { outletSlug } = await params;
  const outlet = await prisma.outlet.findUnique({
    where: { slug: outletSlug },
    include: {
      tenant: { select: { name: true, fssaiNumber: true, gstin: true } },
      menuCategories: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        include: {
          items: { where: { inStock: true }, orderBy: { featured: "desc" } },
        },
      },
    },
  });

  if (!outlet) notFound();

  return (
    <DigitalMenuClient
      outletSlug={outlet.slug}
      outletName={outlet.name}
      tenantName={outlet.tenant.name}
      fssaiNumber={outlet.tenant.fssaiNumber}
      categories={outlet.menuCategories}
    />
  );
}
