import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createPaymentOrder } from "@/lib/adapters/payment";

const orderSchema = z.object({
  outletSlug: z.string(),
  orderType: z.enum(["DINE_IN", "TAKEAWAY", "DELIVERY", "ROOM_SERVICE"]).default("DINE_IN"),
  tableOrRoomLabel: z.string().min(1).max(40),
  customerName: z.string().min(2).max(80),
  customerPhone: z.string().min(8).max(20),
  notes: z.string().max(400).optional(),
  items: z.array(z.object({ menuItemId: z.string(), quantity: z.number().int().min(1).max(25) })).min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please check your cart and customer details." }, { status: 400 });
    }

    const outlet = await prisma.outlet.findUnique({ where: { slug: parsed.data.outletSlug } });
    if (!outlet) return NextResponse.json({ error: "Outlet not found" }, { status: 404 });

    const itemIds = parsed.data.items.map((i) => i.menuItemId);
    const dbItems = await prisma.menuItem.findMany({
      where: { id: { in: itemIds }, outletId: outlet.id, inStock: true },
    });

    if (dbItems.length === 0) {
      return NextResponse.json({ error: "No valid menu items selected" }, { status: 400 });
    }

    const itemMap = new Map(dbItems.map((i) => [i.id, i]));
    let subtotalPaise = 0;
    const orderLines: Array<{
      menuItemId: string;
      nameSnapshot: string;
      pricePaise: number;
      quantity: number;
      lineTotalPaise: number;
    }> = [];

    for (const line of parsed.data.items) {
      const m = itemMap.get(line.menuItemId);
      if (!m) continue;
      const lineTotalPaise = m.pricePaise * line.quantity;
      subtotalPaise += lineTotalPaise;
      orderLines.push({
        menuItemId: m.id,
        nameSnapshot: m.name,
        pricePaise: m.pricePaise,
        quantity: line.quantity,
        lineTotalPaise,
      });
    }

    const taxPaise = Math.round(subtotalPaise * 0.05); // 5% restaurant GST
    const totalPaise = subtotalPaise + taxPaise;
    const orderNumber = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoiceNumber = `GST-${Date.now().toString().slice(-6)}`;

    const payment = await createPaymentOrder({
      amountPaise: totalPaise,
      receipt: orderNumber,
    });

    const created = await prisma.directOrder.create({
      data: {
        outletId: outlet.id,
        orderNumber,
        orderType: parsed.data.orderType,
        tableOrRoomLabel: parsed.data.tableOrRoomLabel,
        customerName: parsed.data.customerName,
        customerPhone: parsed.data.customerPhone,
        status: payment.status === "paid" ? "ACCEPTED" : "PENDING_PAYMENT",
        subtotalPaise,
        taxPaise,
        totalPaise,
        paymentRef: payment.orderId,
        paymentStatus: payment.status === "paid" ? "PAID" : "PENDING",
        invoiceNumber,
        notes: parsed.data.notes ?? null,
        items: { create: orderLines },
      },
      include: { items: true },
    });

    return NextResponse.json({ ok: true, order: created, payment });
  } catch {
    return NextResponse.json({ error: "Could not place order" }, { status: 500 });
  }
}
