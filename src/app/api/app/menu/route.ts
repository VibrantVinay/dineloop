import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAuth, requireTenantId } from "@/lib/auth";

export async function GET(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user, new URL(req.url).searchParams.get("tenantId"));
    const [tenant, outlets, categories, orders, reservations, waitlist] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { name: true, gstin: true, fssaiNumber: true } }),
      prisma.outlet.findMany({ where: { tenantId }, select: { id: true, name: true, slug: true, address: true } }),
      prisma.menuCategory.findMany({
        where: { outlet: { tenantId } },
        include: { items: { orderBy: { name: "asc" } } },
        orderBy: { sortOrder: "asc" },
      }),
      prisma.directOrder.findMany({
        where: { outlet: { tenantId } },
        include: { items: true, outlet: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.tableReservation.findMany({
        where: { outlet: { tenantId } },
        orderBy: { reservedFor: "asc" },
        take: 30,
      }),
      prisma.waitlistEntry.findMany({
        where: { outlet: { tenantId } },
        orderBy: { createdAt: "desc" },
        take: 20,
      }),
    ]);

    return NextResponse.json({ tenant, outlets, categories, orders, reservations, waitlist });
  } catch (err) {
    return handleApiError(err);
  }
}

const createItemSchema = z.object({
  categoryId: z.string(),
  name: z.string().min(2).max(80),
  description: z.string().max(240).default(""),
  priceRupees: z.coerce.number().positive(),
  isVeg: z.boolean().default(true),
  isVegan: z.boolean().default(false),
  isJain: z.boolean().default(false),
  spiceLevel: z.string().default("Medium"),
});

export async function POST(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const parsed = createItemSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: "Invalid menu item" }, { status: 400 });

    const cat = await prisma.menuCategory.findUnique({
      where: { id: parsed.data.categoryId },
      include: { outlet: true },
    });
    if (!cat || cat.outlet.tenantId !== tenantId) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const item = await prisma.menuItem.create({
      data: {
        outletId: cat.outletId,
        categoryId: cat.id,
        name: parsed.data.name,
        description: parsed.data.description,
        pricePaise: Math.round(parsed.data.priceRupees * 100),
        isVeg: parsed.data.isVeg,
        isVegan: parsed.data.isVegan,
        isJain: parsed.data.isJain,
        spiceLevel: parsed.data.spiceLevel,
      },
    });
    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireAuth(["SUPER_ADMIN", "TENANT_OWNER", "OUTLET_MANAGER"]);
    const tenantId = requireTenantId(user);
    const body = (await req.json()) as { itemId: string; inStock: boolean };
    const existing = await prisma.menuItem.findUnique({
      where: { id: body.itemId },
      include: { outlet: true },
    });
    if (!existing || existing.outlet.tenantId !== tenantId) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    const updated = await prisma.menuItem.update({
      where: { id: existing.id },
      data: { inStock: body.inStock },
    });
    return NextResponse.json({ item: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
